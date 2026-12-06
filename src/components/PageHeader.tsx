import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

interface PageHeaderProps {
  title: string;
  subtitle: string;
  showMenuButton?: boolean;
  onOpenMenu?: () => void;
  rightContent?: React.ReactNode;
}

export function PageHeader({
  title,
  subtitle,
  showMenuButton,
  onOpenMenu,
  rightContent,
}: PageHeaderProps) {
  return (
    <View style={styles.topBar}>
      <View style={styles.left}>
        {showMenuButton && onOpenMenu ? (
          <Pressable style={styles.menuBtn} onPress={onOpenMenu}>
            <Text style={styles.menuBtnText}>☰</Text>
          </Pressable>
        ) : null}
        <View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
      </View>
      {rightContent ? <View style={styles.right}>{rightContent}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  menuBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuBtnText: {
    fontSize: 18,
    color: '#0F172A',
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: '#0F172A',
  },
  subtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
  },
});
