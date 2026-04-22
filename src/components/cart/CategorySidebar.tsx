import { useTheme } from '@/src/context/ThemeContext';
import { Category } from '@/src/data/products';
import { C } from '@/src/theme';
import { Feather } from '@expo/vector-icons';
import React from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';

interface CategorySidebarProps {
    categories: Category[];
    activeCategory: string;
    onSelect: (id: string) => void;
}
export default function CategorySidebar({ categories, activeCategory, onSelect }: CategorySidebarProps) {
    const { theme, isDark } = useTheme();

    return (
        <View
            style={{
                width: 92,
                backgroundColor: isDark ? theme.cardSolid : theme.brand,
                borderRightWidth: 1,
                borderRightColor: theme.border,
                paddingTop: 8,
            }}
        >
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 20 }}
            >
                {categories.map((cat) => {
                    const isActive = cat.id === activeCategory;
                    return (
                        <TouchableOpacity
                            key={cat.id}
                            onPress={() => onSelect(cat.id)}
                            activeOpacity={0.7}
                            style={{
                                alignItems: 'center',
                                paddingVertical: 12,
                                paddingHorizontal: 4,
                                marginHorizontal: 6,
                                marginVertical: 2,
                                borderRadius: 14,
                                backgroundColor: isActive
                                    ? theme.brandSoft
                                    : 'transparent',
                                borderWidth: isActive ? 1 : 0,
                                borderColor: isActive ? theme.brand + '40' : 'transparent',
                            }}
                        >
                            <View
                                style={{
                                    width: 40,
                                    height: 40,
                                    borderRadius: 12,
                                    backgroundColor: isActive ? isDark ? theme.brand : theme.brand : 'rgba(255, 255, 255, 0.12)',
                                    /**? 'theme.brand'
                                     : theme.brandSoft, */
                                    //: 'blue',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    marginBottom: 6,
                                }}
                            >
                                <Feather
                                    name={cat.icon as any}
                                    size={18}
                                    color={isActive ? C.white : 'rgba(200, 200, 200, 0.89)'}
                                />
                            </View>
                            <Text
                                style={{
                                    color: isActive ? theme.brand : 'rgba(255, 255, 255, 0.89)',
                                    fontSize: 10,
                                    fontWeight: isActive ? '800' : '600',
                                    textAlign: 'center',
                                    lineHeight: 13,
                                }}
                                numberOfLines={2}
                            >
                                {cat.label}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </ScrollView>
        </View>
    );
}
