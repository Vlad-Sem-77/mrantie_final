import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useMemo, useState } from "react";
import {
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Payment, PaymentType, useApp } from "@/context/AppContext";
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

// TYPE_COLOR is derived from theme inside PaymentOval — see getTypeColor()

function fmt(n: number) {
  return n.toLocaleString("ru-RU") + " ₽";
}

function getMonthKey(dateStr: string): string {
  const parts = dateStr.split(".");
  if (parts.length === 3) return `${parts[1]}.${parts[2]}`;
  return "";
}

function monthLabel(key: string): string {
  const months = [
    "Янв", "Фев", "Мар", "Апр", "Май", "Июн",
    "Июл", "Авг", "Сен", "Окт", "Ноя", "Дек",
  ];
  const parts = key.split(".");
  if (parts.length === 2) {
    const idx = parseInt(parts[0]) - 1;
    return `${months[idx] ?? parts[0]} ${parts[1]}`;
  }
  return key;
}

function getTypeColor(type: PaymentType, colors: ReturnType<typeof useColors>): string {
  if (TYPE_INCOME[type]) return colors.income;
  return colors.expense;
}

function PaymentOval({
  payment,
  onDelete,
  onTogglePaid,
}: {
  payment: Payment;
  onDelete: () => void;
  onTogglePaid: () => void;
}) {
  const colors = useColors();
  const isIncome = TYPE_INCOME[payment.type];
  const typeColor = getTypeColor(payment.type, colors);
  const styles = makeStyles(colors);

  return (
    <View style={[styles.oval, { backgroundColor: isIncome ? colors.income + "18" : colors.expense + "18" }]}>
      <View style={styles.ovalBody}>
        <Text style={styles.ovalObjectName} numberOfLines={1}>
          {payment.objectName}
        </Text>
        <View style={styles.ovalMeta}>
          <Text style={[styles.ovalType, { color: typeColor }]}>
            {TYPE_LABELS[payment.type]}
          </Text>
          <Text style={styles.ovalDot}>·</Text>
          <Text style={styles.ovalDate}>{payment.date}</Text>
          {payment.note ? (
            <>
              <Text style={styles.ovalDot}>·</Text>
              <Text style={styles.ovalNote} numberOfLines={1}>
                {payment.note}
              </Text>
            </>
          ) : null}
        </View>
      </View>

      <View style={styles.ovalRight}>
        <Text style={[styles.ovalAmount, { color: isIncome ? colors.income : colors.expense }]}>
          {isIncome ? "+" : "−"}{fmt(payment.amount)}
        </Text>
        <TouchableOpacity
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            onTogglePaid();
          }}
        >
          <Text
            style={[
              styles.ovalPaidLabel,
              {
                color: payment.paid
                  ? isIncome
                    ? colors.income
                    : colors.expense
                  : colors.mutedForeground,
              },
            ]}
          >
            {payment.paid ? "оплачено" : "не оплачено"}
          </Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity onPress={onDelete} hitSlop={8} style={styles.ovalDelete}>
        <Ionicons name="close-circle" size={18} color={colors.border} />
      </TouchableOpacity>
    </View>
  );
}

export default function HistoryScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { payments, objects, deletePayment, togglePaymentPaid } = useApp();

  const handleDeletePayment = (id: string) => {
    setPaymentToDelete(id);
  };
  const confirmDeletePayment = () => {
    if (paymentToDelete) {
      deletePayment(paymentToDelete);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    }
    setPaymentToDelete(null);
  };
  const [filterOpen, setFilterOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [filterObject, setFilterObject] = useState<string>("all");
  const [filterMonth, setFilterMonth] = useState<string>("all");
  const [paymentToDelete, setPaymentToDelete] = useState<string | null>(null);
  const styles = makeStyles(colors);

  const allMonths = useMemo(() => {
    const keys = new Set(
      payments.map((p) => getMonthKey(p.date)).filter(Boolean)
    );
    return Array.from(keys).sort().reverse();
  }, [payments]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return [...payments]
      .filter((p) => {
        if (filterObject !== "all" && p.objectId !== filterObject) return false;
        if (filterMonth !== "all" && getMonthKey(p.date) !== filterMonth)
          return false;
        if (q) {
          const hay = (
            p.objectName +
            " " +
            TYPE_LABELS[p.type] +
            " " +
            p.note
          ).toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const da = a.date.split(".").reverse().join("");
        const db = b.date.split(".").reverse().join("");
        return db.localeCompare(da);
      });
  }, [payments, filterObject, filterMonth, search]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const p of filtered) {
      if (TYPE_INCOME[p.type]) income += p.amount;
      else expense += p.amount;
    }
    return { income, expense, count: filtered.length };
  }, [filtered]);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const activeFilters =
    filterObject !== "all" || filterMonth !== "all" || search.length > 0;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 12 }]}>
        <Text style={styles.screenTitle}>История</Text>
        <TouchableOpacity
          style={[
            styles.filterIconBtn,
            activeFilters && styles.filterIconBtnActive,
          ]}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setFilterOpen((v) => !v);
          }}
        >
          <Ionicons
            name={filterOpen ? "close" : "funnel-outline"}
            size={20}
            color={activeFilters ? colors.primary : colors.mutedForeground}
          />
          {activeFilters && !filterOpen && <View style={styles.filterDot} />}
        </TouchableOpacity>
      </View>

      {/* Delete payment confirmation */}
      {paymentToDelete && (
        <View style={styles.deleteConfirmOverlay}>
          <View style={styles.deleteConfirmCard}>
            <Text style={styles.deleteConfirmTitle}>Удалить платёж?</Text>
            <Text style={styles.deleteConfirmText}>
              Этот платёж будет удалён безвозвратно.
            </Text>
            <View style={styles.deleteConfirmActions}>
              <TouchableOpacity
                style={[styles.deleteConfirmBtn, styles.deleteConfirmCancel]}
                onPress={() => setPaymentToDelete(null)}
              >
                <Text style={styles.deleteConfirmCancelText}>Отмена</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.deleteConfirmBtn, styles.deleteConfirmDanger]}
                onPress={confirmDeletePayment}
              >
                <Text style={styles.deleteConfirmDangerText}>Удалить</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* Filter panel */}
      {filterOpen && (
        <Animated.View
          entering={FadeIn.duration(180)}
          exiting={FadeOut.duration(150)}
          style={styles.filterPanel}
        >
          <View style={styles.searchRow}>
            <Ionicons
              name="search-outline"
              size={16}
              color={colors.mutedForeground}
              style={styles.searchIcon}
            />
            <TextInput
              style={styles.searchInput}
              value={search}
              onChangeText={setSearch}
              placeholder="Поиск по объекту, типу, заметке..."
              placeholderTextColor={colors.mutedForeground}
              clearButtonMode="while-editing"
            />
          </View>

          <View style={styles.filterGroup}>
            <Text style={styles.filterGroupLabel}>По объекту</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.chipRow}
            >
              <Pressable
                style={[styles.chip, filterObject === "all" && styles.chipActive]}
                onPress={() => setFilterObject("all")}
              >
                <Text
                  style={[
                    styles.chipText,
                    filterObject === "all" && styles.chipTextActive,
                  ]}
                >
                  Все
                </Text>
              </Pressable>
              {objects.map((obj) => (
                <Pressable
                  key={obj.id}
                  style={[
                    styles.chip,
                    filterObject === obj.id && styles.chipActive,
                  ]}
                  onPress={() => setFilterObject(obj.id)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      filterObject === obj.id && styles.chipTextActive,
                    ]}
                  >
                    {obj.name}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          <View style={[styles.filterGroup, { marginBottom: 0 }]}>
            <Text style={styles.filterGroupLabel}>По периоду</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.chipRow}
            >
              <Pressable
                style={[
                  styles.chip,
                  filterMonth === "all" && styles.chipActive,
                ]}
                onPress={() => setFilterMonth("all")}
              >
                <Text
                  style={[
                    styles.chipText,
                    filterMonth === "all" && styles.chipTextActive,
                  ]}
                >
                  Все
                </Text>
              </Pressable>
              {allMonths.map((m) => (
                <Pressable
                  key={m}
                  style={[
                    styles.chip,
                    filterMonth === m && styles.chipActive,
                  ]}
                  onPress={() => setFilterMonth(m)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      filterMonth === m && styles.chipTextActive,
                    ]}
                  >
                    {monthLabel(m)}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </Animated.View>
      )}

      {/* Compact stats row — доходы / расходы / итого */}
      <View style={styles.summaryRowCompact}>
        <View style={[styles.summaryCardCompact, { marginRight: 4 }]}>
          <Text style={[styles.summaryNumCompact, { color: colors.income }]}>
            +{fmt(totals.income)}
          </Text>
          <Text style={styles.summaryLblCompact}>доходы</Text>
        </View>
        <View style={[styles.summaryCardCompact, { marginHorizontal: 4 }]}>
          <Text style={[styles.summaryNumCompact, { color: colors.expense }]}>
            −{fmt(totals.expense)}
          </Text>
          <Text style={styles.summaryLblCompact}>расходы</Text>
        </View>
        <View style={[styles.summaryCardCompact, { marginLeft: 4 }]}>
          <Text
            style={[
              styles.summaryNumCompact,
              {
                color:
                  totals.income - totals.expense >= 0
                    ? colors.income
                    : colors.expense,
              },
            ]}
          >
            {totals.income - totals.expense >= 0 ? "+" : ""}
            {fmt(totals.income - totals.expense)}
          </Text>
          <Text style={styles.summaryLblCompact}>итого</Text>
        </View>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        extraData={payments.length}
        renderItem={({ item, index }) => {
          const currentMonth = getMonthKey(item.date);
          const prevMonth = index > 0 ? getMonthKey(filtered[index - 1].date) : null;
          const showHeader = index === 0 || currentMonth !== prevMonth;
          return (
            <>
              {showHeader && currentMonth ? (
                <View style={styles.monthHeader}>
                  <Text style={styles.monthHeaderText}>{monthLabel(currentMonth)}</Text>
                </View>
              ) : null}
              <PaymentOval
                payment={item}
                onDelete={() => handleDeletePayment(item.id)}
                onTogglePaid={() => togglePaymentPaid(item.id)}
              />
            </>
          );
        }}
        contentContainerStyle={[
          styles.list,
          {
            paddingBottom:
              Platform.OS === "web" ? 34 + 84 : insets.bottom + 84,
          },
        ]}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons
              name="receipt-outline"
              size={54}
              color={colors.border}
            />
            <Text style={styles.emptyTitle}>
              {payments.length === 0
                ? "Нет платежей"
                : "Ничего не найдено"}
            </Text>
            <Text style={styles.emptyText}>
              {payments.length === 0
                ? "Добавляйте платежи из карточки объекта"
                : "Попробуйте изменить фильтры"}
            </Text>
          </View>
        }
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
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingBottom: 10,
    },
    screenTitle: {
      fontSize: 28,
      fontFamily: "Inter_700Bold",
      color: colors.foreground,
      letterSpacing: -0.5,
    },
    filterIconBtn: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
    },
    filterIconBtnActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primary + "15",
    },
    filterDot: {
      position: "absolute",
      top: 6,
      right: 6,
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: colors.primary,
    },
    filterPanel: {
      marginHorizontal: 16,
      marginBottom: 10,
      backgroundColor: colors.card,
      borderRadius: 14,
      paddingVertical: 12,
      paddingHorizontal: 14,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 8,
      elevation: 3,
    },
    searchRow: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.background,
      borderRadius: 10,
      paddingHorizontal: 10,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    searchIcon: { marginRight: 6 },
    searchInput: {
      flex: 1,
      height: 38,
      fontSize: 14,
      color: colors.foreground,
      fontFamily: "Inter_400Regular",
    },
    filterGroup: { marginBottom: 10 },
    filterGroupLabel: {
      fontSize: 11,
      color: colors.mutedForeground,
      fontFamily: "Inter_500Medium",
      textTransform: "uppercase" as const,
      letterSpacing: 0.5,
      marginBottom: 6,
    },
    chipRow: { flexDirection: "row" },
    monthHeader: {
      paddingTop: 14,
      paddingBottom: 6,
      paddingHorizontal: 4,
    },
    monthHeaderText: {
      fontSize: 13,
      fontFamily: "Inter_600SemiBold",
      color: colors.mutedForeground,
      textTransform: "uppercase" as const,
      letterSpacing: 0.8,
    },
    chip: {
      paddingHorizontal: 12,
      paddingVertical: 5,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      marginRight: 6,
      backgroundColor: colors.background,
    },
    chipActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primary + "18",
    },
    chipText: {
      fontSize: 12,
      color: colors.mutedForeground,
      fontFamily: "Inter_500Medium",
    },
    chipTextActive: {
      color: colors.primary,
      fontFamily: "Inter_600SemiBold",
    },
    summaryRowCompact: {
      flexDirection: "row",
      marginHorizontal: 16,
      marginBottom: 10,
    },
    summaryCardCompact: {
      flex: 1,
      backgroundColor: colors.card,
      borderRadius: 10,
      paddingVertical: 8,
      paddingHorizontal: 6,
      alignItems: "center",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 3,
      elevation: 2,
    },
    summaryNumCompact: {
      fontSize: 12,
      fontFamily: "Inter_700Bold",
      color: colors.foreground,
    },
    summaryLblCompact: {
      fontSize: 9,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
      marginTop: 1,
    },
    list: { paddingHorizontal: 16, paddingTop: 2 },
    oval: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.card,
      borderRadius: 40,
      paddingVertical: 11,
      paddingHorizontal: 14,
      marginBottom: 8,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 4,
      elevation: 2,
    },
    ovalBody: { flex: 1, marginRight: 6 },
    ovalObjectName: {
      fontSize: 13,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
    },
    ovalMeta: {
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap" as const,
      gap: 3,
      marginTop: 2,
    },
    ovalType: { fontSize: 11, fontFamily: "Inter_500Medium" },
    ovalDot: { fontSize: 11, color: colors.mutedForeground },
    ovalDate: {
      fontSize: 11,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
    },
    ovalNote: {
      fontSize: 11,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
      fontStyle: "italic" as const,
      flex: 1,
    },
    ovalRight: { alignItems: "flex-end", marginRight: 6 },
    ovalAmount: { fontSize: 13, fontFamily: "Inter_700Bold" },
    ovalPaidLabel: {
      fontSize: 10,
      fontFamily: "Inter_400Regular",
      marginTop: 2,
    },
    ovalDelete: { padding: 2 },
    empty: {
      alignItems: "center",
      justifyContent: "center",
      paddingTop: 60,
      gap: 10,
    },
    emptyTitle: {
      fontSize: 17,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
    },
    emptyText: {
      fontSize: 13,
      color: colors.mutedForeground,
      textAlign: "center",
      paddingHorizontal: 40,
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
