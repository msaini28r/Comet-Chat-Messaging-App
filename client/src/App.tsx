import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthContext";
import { CometChatGate } from "./chat/CometChatGate";
import { AppLayout } from "./layout/AppLayout";
import { ConversationsPage } from "./pages/ConversationsPage";
import { FriendRequestsPage } from "./pages/FriendRequestsPage";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { UsersPage } from "./pages/UsersPage";
import { ProtectedRoute } from "./routes/ProtectedRoute";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<CometChatGate />}>
              <Route element={<AppLayout />}>
                <Route path="/users" element={<UsersPage />} />
                <Route path="/requests" element={<FriendRequestsPage />} />
                <Route path="/conversations" element={<ConversationsPage />} />
              </Route>
            </Route>
          </Route>
          <Route path="/" element={<Navigate to="/users" replace />} />
          <Route path="*" element={<Navigate to="/users" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
