import Layout from "../components/Layout";
import PaneList from "../components/PaneList";
import { useAuth } from "../hooks/useAuth";
import { useWebSocket } from "../hooks/useWebSocket";

export default function HomePage() {
  const { token } = useAuth();
  const { lastMessage } = useWebSocket(token);

  return (
    <Layout>
      <PaneList token={token} lastMessage={lastMessage} />
    </Layout>
  );
}
