import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import AddObjectModal from "@/components/AddObjectModal";
import { Payment, PaymentType, RentalObject, useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";

function fmt(n: number) {
  return n.toLocaleString("ru-RU") + " ₽";
}

function daysInMonth(year: number, month: number): number {
  // month is 0-based (Date.getMonth())
  return new Date(year, month + 1, 0).getDate();
}

function useOverdue(obj: RentalObject): boolean {
  const { payments } = useApp();
  if (!obj.paymentDay || obj.status !== "active") return false;
  const today = new Date();
  const todayDay = today.getDate();
  const currentMonth = today.getMonth();
  const currentYear = today.getFullYear();
  // Clamp paymentDay to the actual number of days in the current month
  // e.g. paymentDay=31 in February (28 days) becomes effective day 28
  const effectiveDueDay = Math.min(obj.paymentDay, daysInMonth(currentYear, currentMonth));
  if (todayDay < effectiveDueDay) return false;
  const hasPaid = payments.some(
    (p) =>
      p.objectId === obj.id &&
      p.type === "rent" &&
      p.paid &&
      (() => {
        const d = new Date(p.date);
        return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
      })()
  );
  return !hasPaid;
}

function hasRentPaymentThisMonth(obj: RentalObject, payments: Payment[]) {
  const today = new Date();
  const currentMonth = today.getMonth();
  const currentYear = today.getFullYear();
  return payments.some(
    (p) =>
      p.objectId === obj.id &&
      p.type === "rent" &&
      p.paid &&
      (() => {
        const d = new Date(p.date);
        return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
      })()
  );
}

function hasExpensePaymentThisMonth(obj: RentalObject, payments: Payment[]) {
  const today = new Date();
  const currentMonth = today.getMonth();
  const currentYear = today.getFullYear();
  const expenseTypes: PaymentType[] = ["utilities", "capital_repair", "tax", "other_expense"];
  return payments.some(
    (p) =>
      p.objectId === obj.id &&
      expenseTypes.includes(p.type) &&
      p.paid &&
      (() => {
        const d = new Date(p.date);
        return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
      })()
  );
}

function ObjectCard({ obj, index }: { obj: RentalObject; index: number }) {
  const { payments, deleteObject } = useApp();
  const colors = useColors();
  const styles = makeStyles(colors);
  const isActive = obj.status === "active";
  const isOverdue = useOverdue(obj);
  const rentPaid = hasRentPaymentThisMonth(obj, payments);
  const expensePaid = hasExpensePaymentThisMonth(obj, payments);

  const handleDelete = () => {
    Alert.alert("Удалить объект", `Удалить "${obj.name}" и все его платежи?`, [
      { text: "Отмена", style: "cancel" },
      {
        text: "Удалить",
        style: "destructive",
        onPress: () => {
          deleteObject(obj.id);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        },
      },
    ]);
  };

  return (
    <Animated.View entering={FadeInDown.delay(index * 60).springify()}>
      <Pressable
        style={({ pressed }) => [
          styles.card,
          {
            borderLeftColor: isActive ? colors.primary : colors.border,
            shadowColor: isActive ? colors.primary : "#000",
            shadowOpacity: isActive ? 0.15 : 0.09,
          },
          pressed && { opacity: 0.82, transform: [{ scale: 0.99 }] },
        ]}
        onPress={() => router.push({ pathname: "/object-detail", params: { id: obj.id } })}
      >
        <View style={styles.cardTop}>
          <View style={styles.cardLeft}>
            <Text style={styles.cardName} numberOfLines={1}>
              {obj.name}
            </Text>
            {obj.address ? (
              <Text style={styles.cardAddress} numberOfLines={1}>
                {obj.address}
              </Text>
            ) : null}
          </View>
          <View style={styles.cardTopRight}>
            {isOverdue && (
              <View style={styles.overdueBadge}>
                <Ionicons name="alert-circle-outline" size={12} color="#B45309" />
                <Text style={styles.overdueText}>Нет оплаты</Text>
              </View>
            )}
            <View style={[styles.statusBadge, isActive ? styles.statusActive : styles.statusVacant]}>
              <View style={[styles.statusDot, { backgroundColor: isActive ? colors.income : colors.expense }]} />
              <Text style={[styles.statusText, isActive ? styles.statusActiveText : styles.statusVacantText]}>
                {isActive ? "Арендовано" : "Не арендовано"}
              </Text>
            </View>
            <TouchableOpacity
              onPress={handleDelete}
              style={styles.deleteBtn}
              hitSlop={8}
              activeOpacity={0.6}
            >
              <Ionicons name="trash-outline" size={18} color={colors.expense} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.cardBottom}>
          <View style={styles.metaItem}>
            <Text style={styles.metaLabel}>Аренда</Text>
            <Text style={[styles.metaValue, { color: rentPaid ? colors.income : colors.foreground }]}>
              {fmt(obj.rent)}
            </Text>
          </View>
          <View style={styles.metaSep} />
          <View style={styles.metaItem}>
            <Text style={styles.metaLabel}>Расходы</Text>
            <Text style={[styles.metaValue, { color: expensePaid ? colors.expense : colors.foreground }]}>
              {fmt((obj.expenses ?? []).reduce((s, e) => s + e.amount, 0))}
            </Text>
          </View>
          <View style={styles.metaSep} />
          <View style={styles.metaItem}>
            <Text style={styles.metaLabel}>Залог</Text>
            <Text style={styles.metaValue}>{fmt(obj.deposit)}</Text>
          </View>
        </View>

        {obj.tenant ? (
          <View style={styles.tenantRow}>
            <Ionicons name="person-outline" size={13} color={colors.mutedForeground} />
            <Text style={styles.tenantText} numberOfLines={1}>
              {obj.tenant}
            </Text>
          </View>
        ) : null}
      </Pressable>
    </Animated.View>
  );
}

export default function ObjectsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { objects } = useApp();
  const [modalVisible, setModalVisible] = useState(false);
  const styles = makeStyles(colors);

  const topPad = Platform.OS === "web" ? 67 : insets.top;

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: topPad + 12 }]}>
        <Text style={styles.screenTitle}>Объекты</Text>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setModalVisible(true);
          }}
        >
          <Ionicons name="add" size={26} color={colors.primaryForeground} />
        </TouchableOpacity>
      </View>

      <FlatList
        data={objects}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => <ObjectCard obj={item} index={index} />}
        contentContainerStyle={[
          styles.list,
          { paddingBottom: Platform.OS === "web" ? 34 + 84 : insets.bottom + 84 },
        ]}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="home-outline" size={64} color={colors.border} />
            <Text style={styles.emptyTitle}>Нет объектов</Text>
            <Text style={styles.emptyText}>
              Нажмите + чтобы добавить первый объект аренды
            </Text>
          </View>
        }
      />

      <AddObjectModal visible={modalVisible} onClose={() => setModalVisible(false)} />
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingBottom: 12,
    },
    screenTitle: {
      fontSize: 28,
      fontFamily: "Inter_700Bold",
      color: colors.foreground,
      letterSpacing: -0.5,
    },
    addBtn: {
      backgroundColor: colors.primary,
      width: 44,
      height: 44,
      borderRadius: 22,
      alignItems: "center",
      justifyContent: "center",
    },
    list: { paddingHorizontal: 16, paddingTop: 4 },
    card: {
      backgroundColor: colors.card,
      borderRadius: 18,
      padding: 16,
      marginBottom: 12,
      borderLeftWidth: 4,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.09,
      shadowRadius: 12,
      elevation: 4,
    },
    cardTop: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
    },
    cardLeft: { flex: 1, marginRight: 10 },
    cardName: {
      fontSize: 16,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
    },
    cardAddress: {
      fontSize: 13,
      color: colors.mutedForeground,
      marginTop: 2,
      fontFamily: "Inter_400Regular",
    },
    cardTopRight: {
      alignItems: "flex-end",
      gap: 5,
    },
    deleteBtn: {
      padding: 4,
      marginTop: 2,
    },
    overdueBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 20,
      backgroundColor: "#FEF3C7",
    },
    overdueText: {
      fontSize: 11,
      fontFamily: "Inter_600SemiBold",
      color: "#B45309",
    },
    statusBadge: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 20,
      gap: 5,
    },
    statusActive: { backgroundColor: colors.income + "18" },
    statusVacant: { backgroundColor: colors.expense + "18" },
    statusDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
    },
    statusText: { fontSize: 12, fontFamily: "Inter_500Medium" },
    statusActiveText: { color: colors.income },
    statusVacantText: { color: colors.expense },
    divider: {
      height: 1,
      backgroundColor: colors.border,
      marginVertical: 12,
    },
    cardBottom: { flexDirection: "row", alignItems: "center" },
    metaItem: { flex: 1, alignItems: "center" },
    metaSep: { width: 1, height: 30, backgroundColor: colors.border },
    metaLabel: {
      fontSize: 11,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
      marginBottom: 2,
    },
    metaValue: {
      fontSize: 14,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
    },
    tenantRow: {
      flexDirection: "row",
      alignItems: "center",
      marginTop: 10,
      gap: 5,
    },
    tenantText: {
      fontSize: 12,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
      flex: 1,
    },
    empty: {
      alignItems: "center",
      justifyContent: "center",
      paddingTop: 80,
      gap: 10,
    },
    emptyTitle: {
      fontSize: 18,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
    },
    emptyText: {
      fontSize: 14,
      color: colors.mutedForeground,
      textAlign: "center",
      paddingHorizontal: 40,
      fontFamily: "Inter_400Regular",
      lineHeight: 20,
    },
  });
}
