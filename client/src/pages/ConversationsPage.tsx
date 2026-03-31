import { CometChat } from "@cometchat/chat-sdk-javascript";
import {
  CometChatConversations,
  CometChatMessageComposer,
  CometChatMessageHeader,
  CometChatMessageList,
} from "@cometchat/chat-uikit-react";
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { canChatWith } from "../api/client";
import { useAuth } from "../auth/AuthContext";

export function ConversationsPage() {
  const { token } = useAuth();
  const [params] = useSearchParams();
  const openWith = params.get("with");

  const [selectedUser, setSelectedUser] = useState<CometChat.User | undefined>(
    undefined
  );
  const [guardError, setGuardError] = useState<string | null>(null);

  const openUserIfFriend = useCallback(
    async (uid: string) => {
      if (!token) return;
      setGuardError(null);
      try {
        const allowed = await canChatWith(uid, token);
        if (!allowed) {
          setGuardError("You can only chat with users who are your friends.");
          setSelectedUser(undefined);
          return;
        }
        const user = await CometChat.getUser(uid);
        setSelectedUser(user);
      } catch (e) {
        setGuardError(
          e instanceof Error ? e.message : "Could not open conversation"
        );
        setSelectedUser(undefined);
      }
    },
    [token]
  );

  useEffect(() => {
    if (openWith) void openUserIfFriend(openWith);
    else setSelectedUser(undefined);
  }, [openWith, openUserIfFriend]);

  const onConversationClick = useCallback(
    async (conversation: CometChat.Conversation) => {
      if (conversation.getConversationType() !== CometChat.RECEIVER_TYPE.USER) {
        return;
      }
      const withUser = conversation.getConversationWith() as CometChat.User;
      const uid = withUser.getUid();
      if (!token || !uid) return;
      try {
        const allowed = await canChatWith(uid, token);
        if (!allowed) {
          setGuardError("This conversation is not allowed (not friends).");
          return;
        }
        setGuardError(null);
        setSelectedUser(withUser);
      } catch {
        setGuardError("Could not verify friendship.");
      }
    },
    [token]
  );

  return (
    <div className="page conversations-page">
      <div className="page-header">
        <h1>Conversations</h1>
        <p className="lede">
          Built with CometChat React UI Kit. Chats only work between friends.
        </p>
      </div>
      {guardError ? <p className="form-error">{guardError}</p> : null}
      <div className="chat-shell">
        <aside className="chat-sidebar">
          <CometChatConversations
            onItemClick={(c) => void onConversationClick(c)}
          />
        </aside>
        <section className="chat-thread">
          {selectedUser ? (
            <>
              <CometChatMessageHeader user={selectedUser} />
              <div className="message-stack">
                <CometChatMessageList user={selectedUser} />
                <CometChatMessageComposer user={selectedUser} />
              </div>
            </>
          ) : (
            <div className="chat-placeholder">
              Select a conversation or open a chat from{" "}
              <strong>Users</strong> after you are friends.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
