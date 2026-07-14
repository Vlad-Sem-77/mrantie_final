import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import AddObjectModal from "@/components/AddObjectModal";
import AddPaymentModal from "@/components/AddPaymentModal";
import { PaymentType, useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";

const TYPE_LABELS: Record<PaymentType, string> = {
  rent: "Аренда",
  utilities: "Оплата коммуналки",
  utilities_compensation: "Компенсация коммуналки",
  capital_repair: "Капремонт",
  tax: "Налог",
  deposit_received: "Залог получен",
  deposit_returned: "Залог возвращён",
  other_income: "Иной доход",
  other_expense: "Иной расход",
  other: "Прочее (уст.)",
};

const TYPE_INCOME: Record<PaymentType, boolean> = {
  rent: true,
  utilities: false,
  utilities_compensation: true,
  capital_repair: false,
  tax: false,
  deposit_received: true,
  deposit_returned: false,
  other_income: true,
  other_expense: false,
  other: true,
};

function fmt(n: number) {
  return n.toLocaleString("ru-RU") + " ₽";
}

export default function ObjectDetailScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { objects, payments, deleteObject, deletePayment } = useApp();

  const [editModalVisible, setEditModalVisible] = useState(false);
  const [paymentModalVisible, setPaymentModalVisible] = useState(false);
  const [presetPaymentType, setPresetPaymentType] = useState<PaymentType | null>(null);
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);

  const obj = useMemo(() => objects.find((o) => o.id === id), [objects, id]);
  const objPayments = useMemo(
    () =>
      payments
        .filter((p) => p.objectId === id)
        .sort((a, b) =>
          b.date.split(".").reverse().join("").localeCompare(a.date.split(".").reverse().join(""))
        ),
    [payments, id]
  );

  const objStats = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const p of objPayments) {
      if (TYPE_INCOME[p.type]) income += p.amount;
      else expense += p.amount;
    }
    return { income, expense, net: income - expense };
  }, [objPayments]);

  const styles = makeStyles(colors);
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  if (!obj) {
    return (
      <View style={styles.container}>
        <Text style={{ color: colors.foreground, padding: 20 }}>Объект не найден</Text>
      </View>
    );
  }

  const handleDelete = () => setDeleteConfirmVisible(true);
  const confirmDelete = () => {
    setDeleteConfirmVisible(false);
    deleteObject(obj.id);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    router.back();
  };

  const openPayment = (type: PaymentType) => {
    setPresetPaymentType(type);
    setPaymentModalVisible(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const isActive = obj.status === "active";

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: topPad + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={26} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {obj.name}
        </Text>
        <View style={styles.headerActions}>
          <TouchableOpacity onPress={() => setEditModalVisible(true)} style={styles.iconBtn} hitSlop={8}>
            <Ionicons name="create-outline" size={22} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity onPress={handleDelete} style={styles.iconBtn} hitSlop={8}>
            <Ionicons name="trash-outline" size={22} color={colors.expense} />
          </TouchableOpacity>
        </View>
      </View>

      {deleteConfirmVisible && (
        <View style={styles.deleteConfirmOverlay}>
          <View style={styles.deleteConfirmCard}>
            <Text style={styles.deleteConfirmTitle}>Удалить объект?</Text>
            <Text style={styles.deleteConfirmText}>
              «{obj.name}» и все его платежи будут удалены безвозвратно.
            </Text>
            <View style={styles.deleteConfirmActions}>
              <TouchableOpacity
                style={[styles.deleteConfirmBtn, styles.deleteConfirmCancel]}
                onPress={() => setDeleteConfirmVisible(false)}
              >
                <Text style={styles.deleteConfirmCancelText}>Отмена</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.deleteConfirmBtn, styles.deleteConfirmDanger]}
                onPress={confirmDelete}
              >
                <Text style={styles.deleteConfirmDangerText}>Удалить</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      <FlatList
        data={objPayments}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <>
            <View style={styles.infoCard}>
              <View style={styles.infoRow}>
                <Ionicons name="location-outline" size={14} color={colors.mutedForeground} />
                <Text style={styles.infoText}>{obj.address || "Адрес не указан"}</Text>
              </View>
              <View style={styles.infoRow}>
                <Ionicons name="person-outline" size={14} color={colors.mutedForeground} />
                <Text style={styles.infoText}>{obj.tenant || "Арендатор не указан"}</Text>
              </View>
              <View style={styles.infoRow}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: isActive ? colors.income : colors.mutedForeground }} />
                <Text style={[styles.infoText, { color: isActive ? colors.income : colors.mutedForeground }]}>
                  {isActive ? "Арендовано" : "Не арендовано"}
                </Text>
              </View>
            </View>

            <View style={styles.metricsRow}>
              <View style={styles.metricCard}>
                <Text style={styles.metricLabel}>Аренда</Text>
                <Text style={[styles.metricValue, { color: colors.income }]}>{fmt(obj.rent)}</Text>
              </View>
              {obj.otherIncome > 0 && (
                <View style={styles.metricCard}>
                  <Text style={styles.metricLabel}>Др. доходы</Text>
                  <Text style={[styles.metricValue, { color: colors.income }]}>{fmt(obj.otherIncome)}</Text>
                </View>
              )}
              <View style={styles.metricCard}>
                <Text style={styles.metricLabel}>Расходы</Text>
                <Text style={[styles.metricValue, { color: colors.expense }]}>
                  {fmt((obj.expenses ?? []).reduce((s, e) => s + e.amount, 0))}
                </Text>
              </View>
              <View style={styles.metricCard}>
                <Text style={styles.metricLabel}>Залог</Text>
                <Text style={styles.metricValue}>{fmt(obj.deposit)}</Text>
              </View>
            </View>

            <View style={styles.summaryCard}>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Получено</Text>
                <Text style={[styles.summaryValue, { color: colors.income }]}>+{fmt(objStats.income)}</Text>
              </View>
              <View style={styles.summarySep} />
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Расходы</Text>
                <Text style={[styles.summaryValue, { color: colors.expense }]}>−{fmt(objStats.expense)}</Text>
              </View>
              <View style={styles.summarySep} />
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Итого</Text>
                <Text style={[styles.summaryValue, { color: objStats.net >= 0 ? colors.income : colors.expense, fontSize: 15 }]}>
                  {objStats.net >= 0 ? "+" : ""}{fmt(objStats.net)}
                </Text>
              </View>
            </View>

            <Text style={styles.sectionTitle}>Добавить платёж</Text>
            <View style={styles.paymentBtns}>
              <View style={styles.paymentBtnsRow}>
                <TouchableOpacity style={[styles.payBtn, styles.payBtnRent]} onPress={() => openPayment("rent")}>
                  <Ionicons name="home" size={20} color={colors.income} />
                  <Text style={[styles.payBtnText, { color: colors.income }]}>Аренда</Text>
                  <Text style={styles.payBtnAmount}>{fmt(obj.rent)}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.payBtn, styles.payBtnUtils]} onPress={() => openPayment("utilities")}>
                  <Ionicons name="flash" size={20} color={colors.expense} />
                  <Text style={[styles.payBtnText, { color: colors.expense }]}>Расходы</Text>
                  <Text style={[styles.payBtnAmount, { color: colors.expense }]}>
                    {fmt((obj.expenses ?? []).reduce((s, e) => s + e.amount, 0))}
                  </Text>
                </TouchableOpacity>
              </View>
              <View style={styles.paymentBtnsRow}>
                <TouchableOpacity style={[styles.payBtn, styles.payBtnDeposit]} onPress={() => openPayment("deposit_received")}>
                  <Ionicons name="shield-checkmark" size={20} color={colors.primary} />
                  <Text style={[styles.payBtnText, { color: colors.primary }]}>Залог</Text>
                  <Text style={[styles.payBtnAmount, { color: colors.primary }]}>{fmt(obj.deposit)}</Text>
                </TouchableOpacity>
              </View>
            </View>

            <Text style={styles.sectionTitle}>История платежей</Text>
          </>
        }
        renderItem={({ item }) => {
          const isIncome = TYPE_INCOME[item.type];
          return (
            <View style={styles.paymentRow}>
              <View style={[styles.typeIcon, { backgroundColor: isIncome ? colors.income + "18" : colors.expense + "18" }]}>
                <Ionicons name={isIncome ? "arrow-down" : "arrow-up"} size={14} color={isIncome ? colors.income : colors.expense} />
              </View>
              <View style={styles.paymentInfo}>
                <Text style={styles.paymentType}>{TYPE_LABELS[item.type]}</Text>
                <Text style={styles.paymentDate}>{item.date}</Text>
                {item.note ? <Text style={styles.paymentNote}>{item.note}</Text> : null}
              </View>
              <View style={styles.paymentRight}>
                <Text style={[styles.paymentAmount, { color: isIncome ? colors.income : colors.expense }]}>
                  {isIncome ? "+" : "−"}{fmt(item.amount)}
                </Text>
                <Text style={[styles.paymentPaid, { color: item.paid ? (isIncome ? colors.income : colors.expense) : colors.mutedForeground }]}>
                  {item.paid ? "оплачено" : "не оплачено"}
                </Text>
              </View>
              <TouchableOpacity onPress={() => deletePayment(item.id)} hitSlop={8}>
                <Ionicons name="trash-outline" size={15} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyPayments}>
            <Text style={styles.emptyText}>Платежей пока нет</Text>
          </View>
        }
        contentContainerStyle={[
          styles.list,
          { paddingBottom: Platform.OS === "web" ? 34 + 30 : insets.bottom + 30 },
        ]}
        showsVerticalScrollIndicator={false}
      />

      <AddObjectModal
        visible={editModalVisible}
        onClose={() => setEditModalVisible(false)}
        editObject={obj}
      />
      <AddPaymentModal
        visible={paymentModalVisible}
        onClose={() => setPaymentModalVisible(false)}
        selectedObject={obj}
        presetType={presetPaymentType}
      />
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 12,
      paddingBottom: 10,
      gap: 6,
    },
    backBtn: { padding: 4 },
    headerTitle: {
      flex: 1,
      fontSize: 18,
      fontFamily: "Inter_700Bold",
      color: colors.foreground,
      letterSpacing: -0.3,
    },
    headerActions: {
      flexDirection: "row",
      gap: 6,
    },
    iconBtn: {
      padding: 8,
      minWidth: 40,
      minHeight: 40,
      alignItems: "center",
      justifyContent: "center",
    },
    list: {
      paddingHorizontal: 16,
    },
    infoCard: {
      backgroundColor: colors.card,
      borderRadius: 14,
      padding: 14,
      marginBottom: 10,
      gap: 8,
    },
    infoRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
    },
    infoText: {
      fontSize: 13,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
      flex: 1,
    },
    metricsRow: {
      flexDirection: "row",
      gap: 8,
      marginBottom: 10,
    },
    metricCard: {
      flex: 1,
      backgroundColor: colors.card,
      borderRadius: 12,
      padding: 12,
      alignItems: "center",
    },
    metricLabel: {
      fontSize: 11,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
      marginBottom: 4,
    },
    metricValue: {
      fontSize: 14,
      fontFamily: "Inter_700Bold",
      color: colors.foreground,
    },
    summaryCard: {
      backgroundColor: colors.card,
      borderRadius: 14,
      padding: 14,
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 16,
    },
    summaryItem: {
      flex: 1,
      alignItems: "center",
    },
    summarySep: {
      width: 1,
      height: 34,
      backgroundColor: colors.border,
    },
    summaryLabel: {
      fontSize: 11,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
      marginBottom: 3,
    },
    summaryValue: {
      fontSize: 14,
      fontFamily: "Inter_700Bold",
    },
    sectionTitle: {
      fontSize: 15,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
      marginBottom: 10,
    },
    paymentBtns: {
      gap: 8,
      marginBottom: 16,
    },
    paymentBtnsRow: {
      flexDirection: "row",
      gap: 8,
    },
    payBtn: {
      flex: 1,
      borderRadius: 14,
      paddingVertical: 14,
      paddingHorizontal: 12,
      alignItems: "center",
      gap: 5,
      borderWidth: 1.5,
    },
    payBtnRent: {
      backgroundColor: colors.income + "12",
      borderColor: colors.income + "40",
    },
    payBtnUtils: {
      backgroundColor: colors.expense + "12",
      borderColor: colors.expense + "40",
    },
    payBtnDeposit: {
      backgroundColor: colors.primary + "12",
      borderColor: colors.primary + "40",
    },
    payBtnText: {
      fontSize: 11,
      fontFamily: "Inter_500Medium",
    },
    payBtnAmount: {
      fontSize: 10,
      color: colors.income,
      fontFamily: "Inter_400Regular",
    },
    paymentRow: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.card,
      borderRadius: 12,
      padding: 12,
      marginBottom: 8,
      gap: 10,
    },
    typeIcon: {
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
    },
    paymentInfo: { flex: 1 },
    paymentType: {
      fontSize: 13,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
    },
    paymentDate: {
      fontSize: 12,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
    },
    paymentNote: {
      fontSize: 11,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
      fontStyle: "italic" as const,
    },
    paymentRight: {
      alignItems: "flex-end",
    },
    paymentAmount: {
      fontSize: 14,
      fontFamily: "Inter_700Bold",
    },
    paymentPaid: {
      fontSize: 10,
      fontFamily: "Inter_400Regular",
      marginTop: 1,
    },
    emptyPayments: {
      alignItems: "center",
      paddingTop: 20,
    },
    emptyText: {
      fontSize: 13,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
    },
    deleteConfirmOverlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: "rgba(0,0,0,0.45)",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 100,
      padding: 24,
    },
    deleteConfirmCard: {
      backgroundColor: colors.card,
      borderRadius: 18,
      padding: 22,
      width: "100%",
      maxWidth: 340,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.2,
      shadowRadius: 24,
      elevation: 10,
    },
    deleteConfirmTitle: {
      fontSize: 18,
      fontFamily: "Inter_700Bold",
      color: colors.foreground,
      marginBottom: 8,
      textAlign: "center" as const,
    },
    deleteConfirmText: {
      fontSize: 14,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
      textAlign: "center" as const,
      marginBottom: 20,
      lineHeight: 20,
    },
    deleteConfirmActions: {
      flexDirection: "row",
      gap: 10,
    },
    deleteConfirmBtn: {
      flex: 1,
      borderRadius: 12,
      paddingVertical: 12,
      alignItems: "center",
    },
    deleteConfirmCancel: {
      backgroundColor: colors.border,
    },
    deleteConfirmCancelText: {
      fontSize: 15,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
    },
    deleteConfirmDanger: {
      backgroundColor: colors.expense,
    },
    deleteConfirmDangerText: {
      fontSize: 15,
      fontFamily: "Inter_600SemiBold",
      color: "#fff",
    },
  });
}
