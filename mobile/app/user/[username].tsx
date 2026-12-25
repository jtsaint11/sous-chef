import { useLocalSearchParams } from "expo-router";
import { ProfileScreen } from "../../src/profile-screen";

export default function UserScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  return <ProfileScreen username={username} />;
}
