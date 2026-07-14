import { Ionicons } from "@expo/vector-icons";
import * as FileSystem from "expo-file-system/legacy";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import * as Sharing from "expo-sharing";
import React, { useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PaymentType, useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";

function fmt(n: number) {
  return n.toLocaleString("ru-RU") + " ₽";
}

function ExportMenu({
  visible,
  onClose,
  onReport,
  onBackup,
}: {
  visible: boolean;
  onClose: () => void;
  onReport: () => void;
  onBackup: () => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const styles = makeStyles(colors);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.menuOverlay} onPress={onClose}>
        <View
          style={[
            styles.menuSheet,
            { paddingBottom: Platform.OS === "web" ? 24 : insets.bottom + 12 },
          ]}
        >
          <View style={styles.menuHandle} />
          <Text style={styles.menuTitle}>Выгрузка данных</Text>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => { onClose(); setTimeout(onReport, 250); }}
          >
            <View style={[styles.menuIcon, { backgroundColor: colors.foreground + "12" }]}>
              <Ionicons name="document-text-outline" size={20} color={colors.foreground} />
            </View>
            <View style={styles.menuItemText}>
              <Text style={styles.menuItemTitle}>Сохранить отчёт</Text>
              <Text style={styles.menuItemSub}>читаемый текст для человека (.txt)</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => { onClose(); setTimeout(onBackup, 250); }}
          >
            <View style={[styles.menuIcon, { backgroundColor: colors.primary + "20" }]}>
              <Ionicons name="cloud-upload-outline" size={20} color={colors.primary} />
            </View>
            <View style={styles.menuItemText}>
              <Text style={[styles.menuItemTitle, { color: colors.primary }]}>
                Сохранить для переноса
              </Text>
              <Text style={styles.menuItemSub}>
                резервная копия для переноса данных (.json)
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
          </TouchableOpacity>
        </View>
      </Pressable>
    </Modal>
  );
}

export default function StatsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { objects, payments, exportData } = useApp();
  const styles = makeStyles(colors);
  const [menuVisible, setMenuVisible] = useState(false);

  const stats = useMemo(() => {
    const activeObjects = objects.filter((o) => o.status === "active");

    const totalMonthlyRent = activeObjects.reduce((s, o) => s + o.rent, 0);
    const totalOtherIncome = activeObjects.reduce((s, o) => s + (o.otherIncome ?? 0), 0);
    // Расходы: все объекты (в т.ч. пустующие)
    const totalMonthlyExpenses = objects.reduce(
      (s, o) => s + (o.expenses ?? []).reduce((es, e) => es + e.amount, 0),
      0
    );
    const depositOwed = activeObjects.reduce((s, o) => s + o.deposit, 0);

    const netIncome = totalMonthlyRent + totalOtherIncome - totalMonthlyExpenses;

    const byObject = objects
      .map((obj) => {
        const isActive = obj.status === "active";
        const totalExpenses = (obj.expenses ?? []).reduce((s, e) => s + e.amount, 0);
        const income = isActive ? obj.rent + (obj.otherIncome ?? 0) : 0;
        return {
          id: obj.id,
          name: obj.name,
          address: obj.address,
          status: obj.status,
          net: income - totalExpenses,
          rent: obj.rent,
          otherIncome: obj.otherIncome ?? 0,
          totalExpenses,
          countsInTotal: isActive,
        };
      })
      .sort((a, b) => {
        if (a.countsInTotal !== b.countsInTotal) return a.countsInTotal ? -1 : 1;
        return b.net - a.net;
      });

    // Фактически оплачено (из истории платежей)
    let paidRent = 0;
    let paidExpenses = 0;
    const incomeTypes: PaymentType[] = [
      "rent",
      "deposit_received",
      "utilities_compensation",
      "other_income",
      "other",
    ];
    const expenseTypes: PaymentType[] = [
      "utilities",
      "capital_repair",
      "tax",
      "other_expense",
      "deposit_returned",
    ];
    for (const p of payments) {
      if (incomeTypes.includes(p.type)) paidRent += p.amount;
      if (expenseTypes.includes(p.type)) paidExpenses += p.amount;
    }

    return {
      netIncome,
      totalObjects: objects.length,
      activeCount: activeObjects.length,
      totalMonthlyRent,
      totalOtherIncome,
      totalMonthlyExpenses,
      depositOwed,
      byObject,
      paidRent,
      paidExpenses,
    };
  }, [objects, payments]);

  const saveFile = async (content: string, filename: string, dialogTitle: string) => {
    if (Platform.OS === "web") {
      try {
        const blob = new Blob([content], { type: "text/plain" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
      } catch {
        Alert.alert("Ошибка", "Не удалось сохранить файл");
      }
      return;
    }
    try {
      const path = (FileSystem.documentDirectory ?? "") + filename;
      await FileSystem.writeAsStringAsync(path, content, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(path, { mimeType: "text/plain", dialogTitle });
      } else {
        Alert.alert("Готово", "Файл сохранён");
      }
    } catch {
      Alert.alert("Ошибка", "Не удалось сохранить файл");
    }
  };

  const handleExportReport = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const now = new Date();
    const lines = [
      "==============================",
      "    МУСЬЕ РАНТЬЕ — ОТЧЁТ",
      `    ${now.toLocaleDateString("ru-RU")} ${now.toLocaleTimeString("ru-RU")}`,
      "==============================",
      "",
      `Чистый доход (поступления - расходы): ${fmt(stats.netIncome)}`,
      `Всего объектов:          ${stats.totalObjects}`,
      `Активных (арендовано):   ${stats.activeCount}`,
      `Аренда суммарная/мес:    ${fmt(stats.totalMonthlyRent)}`,
      `Др. поступления/мес:     ${fmt(stats.totalOtherIncome)}`,
      `Расходы суммарные/мес:   ${fmt(stats.totalMonthlyExpenses)}`,
      `Залог к возврату:        ${fmt(stats.depositOwed)}`,
      "",
      `Фактически получено (аренда+прочее): ${fmt(stats.paidRent)}`,
      `Фактически оплачено расходов:         ${fmt(stats.paidExpenses)}`,
      "",
      "------------------------------",
      "СТАТИСТИКА ПО ОБЪЕКТАМ:",
      "------------------------------",
      ...stats.byObject.flatMap((obj) => [
        `${obj.status === "active" ? "● " : "○ "}${obj.name}`,
        ...(obj.address ? [`  Адрес: ${obj.address}`] : []),
        `  Чистый доход: ${fmt(obj.net)}`,
        `  Поступления: ${fmt(obj.rent + obj.otherIncome)} / Расходы: ${fmt(obj.totalExpenses)}`,
      ]),
      "",
      "==============================",
    ];
    saveFile(lines.join("\n"), "rentier_report.txt", "Сохранить отчёт");
  };

  const handleExportMachine = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    saveFile(exportData(), "rentier_backup.json", "Сохранить резервную копию");
  };

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const isPositive = stats.netIncome >= 0;

  const ListHeader = (
    <>
      {/* Big net income card */}
      <LinearGradient
        colors={
          isPositive
            ? [colors.income + "38", colors.income + "12"]
            : [colors.expense + "38", colors.expense + "12"]
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.netCard}
      >
        <Text style={styles.netCardLabel}>Чистый доход</Text>
        <Text
          style={[
            styles.netCardValue,
            { color: isPositive ? colors.income : colors.expense },
          ]}
        >
          {isPositive ? "+" : ""}
          {fmt(stats.netIncome)}
        </Text>
        <Text
          style={[
            styles.netCardSub,
            { color: isPositive ? colors.income : colors.expense, opacity: 0.75 },
          ]}
        >
          поступления минус расходы
        </Text>
      </LinearGradient>

      {/* Row of 3 */}
      <View style={styles.row3}>
        <View style={[styles.squareCard, styles.flex1]}>
          <Ionicons name="home-outline" size={20} color={colors.primary} />
          <Text style={styles.squareValue}>{stats.totalObjects}</Text>
          <Text style={styles.squareLabel}>Объекты</Text>
        </View>
        <View style={[styles.squareCard, styles.flex1]}>
          <Ionicons name="checkmark-circle-outline" size={20} color={colors.income} />
          <Text style={[styles.squareValue, { color: colors.income }]}>
            {stats.activeCount}
          </Text>
          <Text style={styles.squareLabel}>Арендовано</Text>
        </View>
        <View style={[styles.squareCard, styles.flex1]}>
          <Ionicons name="shield-outline" size={20} color={colors.primary} />
          <Text
            style={styles.squareValue}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {fmt(stats.depositOwed)}
          </Text>
          <Text style={styles.squareLabel}>{"Залог\nк возврату"}</Text>
        </View>
      </View>

      {/* Row of 2 */}
      <View style={styles.row2}>
        <View style={[styles.squareCard, styles.flex1]}>
          <Ionicons name="trending-up-outline" size={20} color={colors.income} />
          <Text style={[styles.squareValue, { color: colors.income }]}>
            {fmt(stats.totalMonthlyRent)}
          </Text>
          <Text style={styles.squareLabel}>{"Аренда\nсуммарная"}</Text>
        </View>
        <View style={[styles.squareCard, styles.flex1]}>
          <Ionicons name="flash-outline" size={20} color={colors.expense} />
          <Text style={[styles.squareValue, { color: colors.expense }]}>
            {fmt(stats.totalMonthlyExpenses)}
          </Text>
          <Text style={styles.squareLabel}>{"Расходы\nсуммарные"}</Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Статистика по объектам</Text>
    </>
  );

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: topPad + 12 }]}>
        <Text style={styles.screenTitle}>Статистика</Text>
        <TouchableOpacity
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setMenuVisible(true);
          }}
          style={styles.exportBtn}
        >
          <Ionicons name="share-outline" size={16} color={colors.primary} />
          <Text style={styles.exportBtnText}>Выгрузка</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={stats.byObject}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={ListHeader}
        renderItem={({ item }) => {
          const isActive = item.status === "active";
          return (
            <View style={[styles.objectRow, !isActive && styles.objectRowVacant]}>
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: isActive ? colors.income : colors.mutedForeground },
                ]}
              />
              <View style={styles.objectLeft}>
                <Text
                  style={[
                    styles.objectName,
                    !isActive && { color: colors.mutedForeground },
                  ]}
                  numberOfLines={1}
                >
                  {item.name}
                </Text>
                {item.address ? (
                  <Text style={styles.objectAddress} numberOfLines={1}>
                    {item.address}
                  </Text>
                ) : null}
                {!isActive && (
                  <Text style={styles.vacantLabel}>не арендовано — только расходы</Text>
                )}
              </View>
              <View style={styles.objectRight}>
                {isActive ? (
                  <>
                    <Text
                      style={[
                        styles.objectNet,
                        { color: item.net >= 0 ? colors.income : colors.expense },
                      ]}
                    >
                      {item.net >= 0 ? "+" : ""}
                      {fmt(item.net)}
                    </Text>
                    <Text style={styles.objectSub}>
                      {fmt(item.rent + item.otherIncome)} / {fmt(item.totalExpenses)}
                    </Text>
                  </>
                ) : (
                  <>
                    <Text style={[styles.objectNetVacant, { color: colors.expense }]}>
                      −{fmt(item.totalExpenses)}
                    </Text>
                    <Text style={styles.objectSubVacant}>
                      расходы
                    </Text>
                  </>
                )}
              </View>
            </View>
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
          <View style={styles.emptyObjects}>
            <Text style={styles.emptyObjectsText}>
              Добавьте объекты, чтобы увидеть статистику
            </Text>
          </View>
        }
      />

      <ExportMenu
        visible={menuVisible}
        onClose={() => setMenuVisible(false)}
        onReport={handleExportReport}
        onBackup={handleExportMachine}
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
      paddingBottom: 12,
    },
    screenTitle: {
      fontSize: 28,
      fontFamily: "Inter_700Bold",
      color: colors.foreground,
      letterSpacing: -0.5,
    },
    exportBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 10,
      borderWidth: 1.5,
      borderColor: colors.primary + "60",
      backgroundColor: colors.primary + "10",
    },
    exportBtnText: {
      fontSize: 13,
      color: colors.primary,
      fontFamily: "Inter_600SemiBold",
    },
    list: { paddingHorizontal: 16, paddingTop: 0 },
    netCard: {
      borderRadius: 20,
      padding: 24,
      alignItems: "center",
      marginBottom: 12,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.10,
      shadowRadius: 14,
      elevation: 4,
    },
    netCardLabel: {
      fontSize: 11,
      fontFamily: "Inter_600SemiBold",
      color: colors.mutedForeground,
      textTransform: "uppercase" as const,
      letterSpacing: 1.2,
      marginBottom: 8,
    },
    netCardValue: {
      fontSize: 40,
      fontFamily: "Inter_700Bold",
      letterSpacing: -1.5,
    },
    netCardSub: {
      fontSize: 12,
      fontFamily: "Inter_400Regular",
      marginTop: 6,
    },
    row3: { flexDirection: "row", gap: 8, marginBottom: 8 },
    row2: { flexDirection: "row", gap: 8, marginBottom: 16 },
    flex1: { flex: 1 },
    squareCard: {
      backgroundColor: colors.card,
      borderRadius: 16,
      padding: 14,
      alignItems: "center",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 8,
      elevation: 2,
      gap: 5,
    },
    squareValue: {
      fontSize: 17,
      fontFamily: "Inter_700Bold",
      color: colors.foreground,
    },
    squareLabel: {
      fontSize: 10,
      color: colors.mutedForeground,
      fontFamily: "Inter_500Medium",
      textAlign: "center",
    },
    sectionTitle: {
      fontSize: 17,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
      marginBottom: 10,
    },
    statusDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      marginRight: 10,
      flexShrink: 0,
    },
    objectRow: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.card,
      borderRadius: 12,
      padding: 14,
      marginBottom: 8,
    },
    objectLeft: { flex: 1, marginRight: 10 },
    objectName: {
      fontSize: 14,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
    },
    objectAddress: {
      fontSize: 11,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
      marginTop: 2,
    },
    objectRight: { alignItems: "flex-end" },
    objectNet: { fontSize: 16, fontFamily: "Inter_700Bold" },
    objectSub: {
      fontSize: 11,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
      marginTop: 2,
    },
    objectRowVacant: { opacity: 0.6 },
    vacantLabel: {
      fontSize: 10,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
      fontStyle: "italic" as const,
      marginTop: 2,
    },
    objectNetVacant: {
      fontSize: 16,
      fontFamily: "Inter_700Bold",
      color: colors.mutedForeground,
    },
    objectSubVacant: {
      fontSize: 11,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
      marginTop: 2,
      textDecorationLine: "line-through" as const,
    },
    emptyObjects: { alignItems: "center", paddingTop: 10 },
    emptyObjectsText: {
      fontSize: 13,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
      textAlign: "center",
    },
    menuOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.45)",
      justifyContent: "flex-end",
    },
    menuSheet: {
      backgroundColor: colors.card,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      paddingHorizontal: 16,
      paddingTop: 12,
    },
    menuHandle: {
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: colors.border,
      alignSelf: "center",
      marginBottom: 14,
    },
    menuTitle: {
      fontSize: 16,
      fontFamily: "Inter_700Bold",
      color: colors.foreground,
      marginBottom: 14,
      paddingHorizontal: 4,
    },
    menuItem: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 14,
      gap: 12,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    menuIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },
    menuItemText: { flex: 1 },
    menuItemTitle: {
      fontSize: 14,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
    },
    menuItemSub: {
      fontSize: 12,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
      marginTop: 1,
    },
  });
}
