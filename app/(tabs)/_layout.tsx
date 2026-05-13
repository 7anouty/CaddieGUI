import PreferencesPopup from "@/src/components/PreferencesPopup";
import { useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { useDeviceType } from "@/src/hooks/useDeviceType";
import { Feather } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { Dimensions, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from 'react-native-svg';

function TabIcon({ name, focused, theme }: { name: any; focused: boolean; theme: any }) {
  return (
    <View style={{ width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }}>
      <Feather
        name={name}
        size={24}
        color={focused ? theme.brand : theme.muted}
        style={{ opacity: focused ? 1 : 0.7 }}
      />
      {focused && (
        <View style={{ position: 'absolute', bottom: -4, width: 4, height: 4, borderRadius: 2, backgroundColor: theme.brand, }} />
      )}
    </View>
  );
}

function BadgeIcon({ path, focused, badge, }: { path: string; focused: boolean; badge: number; theme: any; }) {

  const { theme } = useTheme();
  return (
    <View style={{ width: 32, height: 32, alignItems: "center", justifyContent: 'center' }}>
      <Svg
        width={24}
        height={24}
        viewBox="0 0 24 24"
        fill="none"
        stroke={focused ? theme.brand : theme.muted}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <Path d={path} />
      </Svg>
      {badge > 0 && (
        <View
          style={{
            position: "absolute",
            top: -6,
            right: 0,
            backgroundColor: theme.brand,
            minWidth: 16,
            height: 16,
            borderRadius: 8,
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: 3,
            borderWidth: 1.5,
            borderColor: theme.card,
          }}
        >
          <Text style={{ color: "#FFF", fontSize: 9, fontWeight: "900", lineHeight: 11 }}>
            {badge > 99 ? "99+" : badge}
          </Text>
        </View>
      )}
    </View>
  );
}

export default function TabsLayout() {
  const { theme, isDark } = useTheme();
  const { totalItems } = useCart();
  const { isTablet } = useDeviceType();
  const insets = useSafeAreaInsets();
  const { width: SCREEN_WIDTH } = Dimensions.get("window");

  const MAX_WIDTH = 600;
  const contentWidth = isTablet ? Math.min(SCREEN_WIDTH, MAX_WIDTH) : "100%";

  return (
    <View style={{ flex: 1 }}>
      <PreferencesPopup />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarStyle: {
            backgroundColor: isDark ? theme.cardSolid : "rgba(253, 252, 246, 0.98)",
            shadowColor: theme.brand,
            shadowOffset: { width: 0, height: 10 },
            shadowOpacity: 0.12,
            height: 84,
            paddingBottom: insets.bottom > 0 ? 12 : 0,
            paddingTop: 14,
            borderRadius: 42,
            marginBottom: insets.bottom > 0 ? insets.bottom : 20,
            left: isTablet ? (SCREEN_WIDTH - (typeof contentWidth === 'number' ? contentWidth : SCREEN_WIDTH) + 36) / 2 : 18,
            right: isTablet ? (SCREEN_WIDTH - (typeof contentWidth === 'number' ? contentWidth : SCREEN_WIDTH) + 36) / 2 : 18,
            elevation: 10,
            borderTopWidth: 0,
            borderWidth: 1,
            borderColor: "rgba(30, 77, 62, 0.08)",
            position: "absolute",
          },
          tabBarActiveTintColor: theme.brand,
          tabBarInactiveTintColor: theme.muted,
          tabBarItemStyle: { justifyContent: 'center' },
          tabBarLabelStyle: { display: "none" },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: "Accueil",
            tabBarIcon: ({ focused }) => (
              <TabIcon name="home" focused={focused} theme={theme} />
            ),
          }}
        />

        <Tabs.Screen
          name="search"
          options={{
            title: "Recherche",
            tabBarIcon: ({ focused }) => (
              <TabIcon name="search" focused={focused} theme={theme} />
            ),
          }}
        />

        <Tabs.Screen
          name="favoris"
          options={{
            href: null,
            title: "Favoris",
            tabBarIcon: ({ focused }) => (
              <TabIcon name="heart" focused={focused} theme={theme} />
            ),
          }}
        />

        <Tabs.Screen
          name="recommandations"
          options={{
            title: "Recommandations",
            tabBarIcon: ({ focused }) => (
              <TabIcon name="zap" focused={focused} theme={theme} />
            ),
          }}
        />

        <Tabs.Screen
          name="offre"
          options={{
            title: "Offres",
            tabBarIcon: ({ focused }) => (
              <TabIcon name="tag" focused={focused} theme={theme} />
            ),
          }}
        />

        <Tabs.Screen
          name="panier"
          options={{
            title: "Panier",
            tabBarIcon: ({ focused }) => (
              <BadgeIcon
                path="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"
                focused={focused}
                badge={totalItems}
                theme={theme}
              />
            ),
          }}
        />

        <Tabs.Screen
          name="profil"
          options={{
            title: "Profil",
            tabBarIcon: ({ focused }) => (
              <TabIcon name="user" focused={focused} theme={theme} />
            ),
          }}
        />

        <Tabs.Screen name="historique" options={{ href: null }} />
        <Tabs.Screen
          name="listes"
          options={{
            title: "Listes",
            tabBarIcon: ({ focused }) => (
              <TabIcon name="clipboard" focused={focused} theme={theme} />
            ),
          }}
        />
      </Tabs>
    </View>
  );
}