import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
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

function pickFileWeb(accept: string): Promise<string | null> {
  return new Promise((resolve) => {
    if (typeof document === "undefined") {
      resolve(null);
      return;
    }
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.style.display = "none";
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => resolve(null);
    input.onchange = () => {
      const file = input.files?.[0] ?? null;
      if (!file) {
        resolve(null);
        return;
      }
      reader.readAsText(file);
    };
    document.body.appendChild(input);
    input.click();
    setTimeout(() => input.remove(), 1000);
  });
}

function ExportMenu({
  visible,
  onClose,
  onReport,
  onBackup,
  onImport,
}: {
  visible: boolean;
  onClose: () => void;
  onReport: () => void;
  onBackup: () => void;
  onImport: () => void;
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

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => { onClose(); setTimeout(onImport, 250); }}
          >
            <View style={[styles.menuIcon, { backgroundColor: colors.income + "20" }]}>
              <Ionicons name="cloud-download-outline" size={20} color={colors.income} />
            </View>
            <View style={styles.menuItemText}>
              <Text style={[styles.menuItemTitle, { color: colors.income }]}>
                Загрузить JSON-отчёт
              </Text>
              <Text style={styles.menuItemSub}>
                восстановить данные из файла (.json)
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
  const { objects, payments, exportData, importData } = useApp();
  const styles = makeStyles(colors);
  const [menuVisible, setMenuVisible] = useState(false);

  const stats = useMemo(() => {
    const activeObjects = objects.filter((o) => o.status === "active");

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

    const totalIncome = payments
      .filter((p) => incomeTypes.includes(p.type))
      .reduce((s, p) => s + p.amount, 0);
    const totalExpense = payments
      .filter((p) => expenseTypes.includes(p.type))
      .reduce((s, p) => s + p.amount, 0);
    const netCashFlow = totalIncome - totalExpense;

    const depositReceived = payments
      .filter((p) => p.type === "deposit_received")
      .reduce((s, p) => s + p.amount, 0);
    const depositReturned = payments
      .filter((p) => p.type === "deposit_returned")
      .reduce((s, p) => s + p.amount, 0);
    const depositNet = depositReceived - depositReturned;

    const byObject = objects
      .map((obj) => {
        const objPayments = payments.filter((p) => p.objectId === obj.id);
        const income = objPayments
          .filter((p) => incomeTypes.includes(p.type))
          .reduce((s, p) => s + p.amount, 0);
        const expense = objPayments
          .filter((p) => expenseTypes.includes(p.type))
          .reduce((s, p) => s + p.amount, 0);
        return {
          id: obj.id,
          name: obj.name,
          address: obj.address,
          status: obj.status,
          net: income - expense,
          income,
          expense,
          countsInTotal: obj.status === "active",
        };
      })
      .sort((a, b) => {
        if (a.countsInTotal !== b.countsInTotal) return a.countsInTotal ? -1 : 1;
        return b.net - a.net;
      });

    return {
      netCashFlow,
      totalObjects: objects.length,
      activeCount: activeObjects.length,
      totalIncome,
      totalExpense,
      depositReceived,
      depositReturned,
      depositNet,
      totalPayments: payments.length,
      byObject,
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
      `Итого (доходы - расходы): ${fmt(stats.netCashFlow)}`,
      `Всего объектов:           ${stats.totalObjects}`,
      `Активных (арендовано):    ${stats.activeCount}`,
      `Доходы:                   ${fmt(stats.totalIncome)}`,
      `Расходы:                  ${fmt(stats.totalExpense)}`,
      `Залог получен:            ${fmt(stats.depositReceived)}`,
      `Залог возвращён:          ${fmt(stats.depositReturned)}`,
      `Залог сальдо:             ${fmt(stats.depositNet)}`,
      "",
      "------------------------------",
      "СТАТИСТИКА ПО ОБЪЕКТАМ (ФАКТ):",
      "------------------------------",
      ...stats.byObject.flatMap((obj) => [
        `${obj.status === "active" ? "● " : "○ "}${obj.name}`,
        ...(obj.address ? [`  Адрес: ${obj.address}`] : []),
        `  Итого:       ${fmt(obj.net)}`,
        `  Доходы:      ${fmt(obj.income)} / Расходы: ${fmt(obj.expense)}`,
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

  const handleImport = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      let content: string | null = null;
      if (Platform.OS === "web") {
        content = await pickFileWeb(".json,application/json");
      } else {
        const result = await DocumentPicker.getDocumentAsync({
          type: "application/json",
          copyToCacheDirectory: true,
        });
        if (result.canceled) return;
        const uri = result.assets[0].uri;
        content = await FileSystem.readAsStringAsync(uri);
      }
      if (!content) return;
      Alert.alert(
        "Загрузить JSON-отчёт?",
        "Текущие данные будут заменены данными из файла. Это действие нельзя отменить.",
        [
          { text: "Отмена", style: "cancel" },
          {
            text: "Заменить",
            style: "destructive",
            onPress: () => {
              const ok = importData(content!);
              if (ok) {
                Alert.alert("Готово", "Данные загружены");
              } else {
                Alert.alert("Ошибка", "Не удалось прочитать файл. Проверьте формат JSON.");
              }
            },
          },
        ]
      );
    } catch {
      Alert.alert("Ошибка", "Не удалось загрузить файл");
    }
  };

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const isPositive = stats.netCashFlow >= 0;

  const ListHeader = (
    <>
      {/* Big net cash flow card */}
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
        <Text style={styles.netCardLabel}>Итого</Text>
        <Text
          style={[
            styles.netCardValue,
            { color: isPositive ? colors.income : colors.expense },
          ]}
        >
          {isPositive ? "+" : ""}
          {fmt(stats.netCashFlow)}
        </Text>
        <Text
          style={[
            styles.netCardSub,
            { color: isPositive ? colors.income : colors.expense, opacity: 0.75 },
          ]}
        >
          доходы минус расходы
        </Text>
      </LinearGradient>

      {/* Row of 2: Объекты (узко) + Залог (широко) */}
      <View style={styles.row2}>
        <View style={[styles.squareCard, styles.narrow]}>
          <Ionicons name="home-outline" size={20} color={colors.primary} />
          <View style={styles.inlineValue}>
            <Text style={styles.squareValue}>{stats.totalObjects}</Text>
            <Text style={styles.squareValue}>/</Text>
            <Text style={[styles.squareValue, { color: colors.income }]}>
              {stats.activeCount}
            </Text>
          </View>
          <Text style={styles.squareLabel}>Объекты</Text>
        </View>
        <View style={[styles.squareCard, styles.wide]}>
          <Ionicons name="shield-outline" size={20} color={colors.primary} />
          <Text style={[styles.squareValue, { color: stats.depositNet >= 0 ? colors.income : colors.expense }]}>
            {fmt(stats.depositNet)}
          </Text>
          <Text style={styles.squareLabel}>Залог</Text>
        </View>
      </View>

      {/* Row of 2: Доходы + Расходы одинаковой ширины */}
      <View style={styles.row2}>
        <View style={[styles.squareCard, styles.flex1]}>
          <Ionicons name="trending-up-outline" size={20} color={colors.income} />
          <Text style={[styles.squareValue, { color: colors.income }]}>
            {fmt(stats.totalIncome)}
          </Text>
          <Text style={styles.squareLabel}>Доходы</Text>
        </View>
        <View style={[styles.squareCard, styles.flex1]}>
          <Ionicons name="trending-down-outline" size={20} color={colors.expense} />
          <Text style={[styles.squareValue, { color: colors.expense }]}>
            {fmt(stats.totalExpense)}
          </Text>
          <Text style={styles.squareLabel}>Расходы</Text>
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
                  {fmt(item.income)} / {fmt(item.expense)}
                </Text>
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
        onImport={handleImport}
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
    row2: { flexDirection: "row", gap: 8, marginBottom: 8 },
    flex1: { flex: 1 },
    narrow: { flex: 1 },
    wide: { flex: 2 },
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
    inlineValue: {
      flexDirection: "row",
      alignItems: "center",
      gap: 2,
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
