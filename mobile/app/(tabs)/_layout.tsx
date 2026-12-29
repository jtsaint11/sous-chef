import { Tabs } from "expo-router";
import { Home, MessageCircle, Plus, User } from "lucide-react-native";
import { requestHomeRefresh } from "../../src/home-refresh";
import { OpenBookIcon } from "../../src/save-book";
import { ENABLE_MESSAGES } from "../../src/flags";
import { useReduceMotion } from "../../src/reduce-motion";
import { PassataTabBar } from "../../src/tab-bar";
import { forFadeLift, tabTransitionSpec } from "../../src/tab-transition";
import { useTheme } from "../../src/theme";

export default function TabsLayout() {
  const { colors } = useTheme();
  const reduceMotion = useReduceMotion();
  return (
    <Tabs
      tabBar={(props) => <PassataTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        animation: reduceMotion ? "none" : "fade",
        sceneStyleInterpolator: reduceMotion ? undefined : forFadeLift,
        transitionSpec: reduceMotion ? undefined : tabTransitionSpec,
        sceneStyle: { backgroundColor: colors.paper },
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.paper, borderTopColor: colors.line },
        tabBarLabelStyle: { fontSize: 11 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: "Home", tabBarIcon: ({ color }) => <Home color={color} size={22} strokeWidth={1.6} /> }}
        listeners={({ navigation }) => ({
          tabPress: () => {
            if (navigation.isFocused()) requestHomeRefresh();
          },
        })}
      />
      <Tabs.Screen
        name="cookbook"
        options={{
          title: "Cookbook",
          tabBarIcon: ({ color, focused }) => <OpenBookIcon color={String(color)} size={22} filled={focused} />,
        }}
      />
      <Tabs.Screen name="create" options={{ title: "Create", tabBarIcon: ({ color }) => <Plus color={color} size={22} strokeWidth={1.6} /> }} />
      <Tabs.Screen
        name="messages"
        options={{
          title: "Messages",
          href: ENABLE_MESSAGES ? undefined : null,
          tabBarIcon: ({ color }) => <MessageCircle color={color} size={22} strokeWidth={1.6} />,
        }}
      />
      <Tabs.Screen name="profile" options={{ title: "Profile", tabBarIcon: ({ color }) => <User color={color} size={22} strokeWidth={1.6} /> }} />
    </Tabs>
  );
}
