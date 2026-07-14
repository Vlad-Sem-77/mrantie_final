import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import {
  ExpenseCategory,
  EXPENSE_LABELS,
  ObjectExpense,
  ObjectStatus,
  RentalObject,
  useApp,
} from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";

interface Props {
  visible: boolean;
  onClose: () => void;
  editObject?: RentalObject | null;
}

const ALL_CATEGORIES: ExpenseCategory[] = ["utilities", "tax", "capital_repair", "other"];

interface ExpenseRow {
  category: ExpenseCategory;
  amount: string;
}

export default function AddObjectModal({ visible, onClose, editObject }: Props) {
  const colors = useColors();
  const { addObject, updateObject } = useApp();

  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [tenant, setTenant] = useState("");
  const [rent, setRent] = useState("");
  const [otherIncome, setOtherIncome] = useState("");
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [deposit, setDeposit] = useState("");
  const [status, setStatus] = useState<ObjectStatus>("active");
  const [paymentDay, setPaymentDay] = useState("");

  React.useEffect(() => {
    if (editObject) {
      setName(editObject.name);
      setAddress(editObject.address);
      setTenant(editObject.tenant);
      setRent(editObject.rent.toString());
      setOtherIncome(editObject.otherIncome > 0 ? editObject.otherIncome.toString() : "");
      setExpenses(
        (editObject.expenses ?? []).map((e) => ({
          category: e.category,
          amount: e.amount.toString(),
        }))
      );
      setDeposit(editObject.deposit.toString());
      setStatus(editObject.status);
      setPaymentDay(editObject.paymentDay != null ? editObject.paymentDay.toString() : "");
    } else {
      setName("");
      setAddress("");
      setTenant("");
      setRent("");
      setOtherIncome("");
      setExpenses([]);
      setDeposit("");
      setStatus("active");
      setPaymentDay("");
    }
  }, [editObject, visible]);

  const addExpenseRow = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setExpenses((prev) => [...prev, { category: "utilities", amount: "" }]);
  };

  const removeExpenseRow = (idx: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setExpenses((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateExpenseCategory = (idx: number, category: ExpenseCategory) => {
    setExpenses((prev) =>
      prev.map((e, i) => (i === idx ? { ...e, category } : e))
    );
  };

  const updateExpenseAmount = (idx: number, amount: string) => {
    setExpenses((prev) =>
      prev.map((e, i) => (i === idx ? { ...e, amount } : e))
    );
  };

  const handleSave = () => {
    if (!name.trim()) {
      Alert.alert("Ошибка", "Введите наименование объекта");
      return;
    }
    const parsedExpenses: ObjectExpense[] = expenses
      .map((e) => ({ category: e.category, amount: parseFloat(e.amount) || 0 }))
      .filter((e) => e.amount > 0);

    const parsedPaymentDay = parseInt(paymentDay);
    const data = {
      name: name.trim(),
      address: address.trim(),
      tenant: tenant.trim(),
      rent: parseFloat(rent) || 0,
      otherIncome: parseFloat(otherIncome) || 0,
      expenses: parsedExpenses,
      deposit: parseFloat(deposit) || 0,
      status,
      ...(parsedPaymentDay >= 1 && parsedPaymentDay <= 31
        ? { paymentDay: parsedPaymentDay }
        : { paymentDay: undefined }),
    };

    if (editObject) {
      updateObject(editObject.id, data);
    } else {
      addObject(data);
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onClose();
  };

  const styles = makeStyles(colors);
  const isEdit = !!editObject;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={24} color={colors.mutedForeground} />
          </TouchableOpacity>
          <Text style={styles.title}>{isEdit ? "Редактировать" : "Новый объект"}</Text>
          <TouchableOpacity onPress={handleSave} style={styles.saveBtn}>
            <Text style={styles.saveBtnText}>{isEdit ? "Сохранить" : "Добавить"}</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {/* Наименование */}
          <View style={styles.section}>
            <Text style={styles.label}>Наименование *</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="Например: Квартира на Пушкина"
              placeholderTextColor={colors.mutedForeground}
            />
          </View>

          {/* Адрес */}
          <View style={styles.section}>
            <Text style={styles.label}>Адрес</Text>
            <TextInput
              style={styles.input}
              value={address}
              onChangeText={setAddress}
              placeholder="Улица, дом, квартира"
              placeholderTextColor={colors.mutedForeground}
            />
          </View>

          {/* Арендатор */}
          <View style={styles.section}>
            <Text style={styles.label}>Арендатор (ФИО или компания)</Text>
            <TextInput
              style={styles.input}
              value={tenant}
              onChangeText={setTenant}
              placeholder="Иванов Иван Иванович"
              placeholderTextColor={colors.mutedForeground}
            />
          </View>

          {/* Аренда */}
          <View style={styles.section}>
            <Text style={styles.label}>Аренда, ₽</Text>
            <TextInput
              style={styles.input}
              value={rent}
              onChangeText={setRent}
              placeholder="0"
              placeholderTextColor={colors.mutedForeground}
              keyboardType="numeric"
            />
          </View>

          {/* Др. поступления + Расходы — только при редактировании */}
          {isEdit && (
            <>
              <View style={styles.section}>
                <Text style={styles.label}>Др. поступления, ₽</Text>
                <TextInput
                  style={styles.input}
                  value={otherIncome}
                  onChangeText={setOtherIncome}
                  placeholder="0"
                  placeholderTextColor={colors.mutedForeground}
                  keyboardType="numeric"
                />
              </View>

              <View style={styles.section}>
                <View style={styles.expensesHeader}>
                  <Text style={styles.label}>Расходы, ₽</Text>
                  <TouchableOpacity onPress={addExpenseRow} style={styles.addExpenseBtn}>
                    <Ionicons name="add" size={15} color={colors.primary} />
                    <Text style={styles.addExpenseBtnText}>Добавить</Text>
                  </TouchableOpacity>
                </View>

                {expenses.length === 0 && (
                  <Text style={styles.expensesEmpty}>Расходы не добавлены</Text>
                )}

                {expenses.map((exp, idx) => (
                  <View key={idx} style={styles.expenseCard}>
                    {/* Тип расхода */}
                    <View style={styles.categoryRow}>
                      {ALL_CATEGORIES.map((cat) => (
                        <Pressable
                          key={cat}
                          style={[
                            styles.catBtn,
                            exp.category === cat && styles.catBtnActive,
                          ]}
                          onPress={() => updateExpenseCategory(idx, cat)}
                        >
                          <Text
                            style={[
                              styles.catBtnText,
                              exp.category === cat && styles.catBtnTextActive,
                            ]}
                          >
                            {EXPENSE_LABELS[cat]}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                    {/* Сумма + удалить */}
                    <View style={styles.expenseAmountRow}>
                      <TextInput
                        style={[styles.input, styles.expenseAmountInput]}
                        value={exp.amount}
                        onChangeText={(v) => updateExpenseAmount(idx, v)}
                        placeholder="Сумма, ₽"
                        placeholderTextColor={colors.mutedForeground}
                        keyboardType="numeric"
                      />
                      <TouchableOpacity
                        onPress={() => removeExpenseRow(idx)}
                        style={styles.expenseDeleteBtn}
                        hitSlop={8}
                      >
                        <Ionicons name="trash-outline" size={18} color={colors.expense} />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            </>
          )}

          {/* Залог + День оплаты */}
          <View style={styles.row}>
            <View style={[styles.section, styles.flex]}>
              <Text style={styles.label}>Залог, ₽</Text>
              <TextInput
                style={styles.input}
                value={deposit}
                onChangeText={setDeposit}
                placeholder="0"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="numeric"
              />
            </View>
            <View style={styles.spacer} />
            <View style={[styles.section, styles.flex]}>
              <Text style={styles.label}>День оплаты</Text>
              <TextInput
                style={styles.input}
                value={paymentDay}
                onChangeText={(v) => {
                  const n = v.replace(/[^0-9]/g, "");
                  setPaymentDay(n);
                }}
                placeholder="1–31"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="numeric"
                maxLength={2}
              />
            </View>
          </View>

          {/* Статус */}
          <View style={styles.section}>
            <Text style={styles.label}>Статус</Text>
            <View style={styles.statusRow}>
              <Pressable
                style={[styles.statusBtn, status === "active" && styles.statusBtnActive]}
                onPress={() => setStatus("active")}
              >
                <Text style={[styles.statusBtnText, status === "active" && styles.statusBtnTextActive]}>
                  Арендовано
                </Text>
              </Pressable>
              <Pressable
                style={[styles.statusBtn, status === "vacant" && styles.statusBtnVacant]}
                onPress={() => setStatus("vacant")}
              >
                <Text style={[styles.statusBtnText, status === "vacant" && styles.statusBtnTextVacant]}>
                  Не арендовано
                </Text>
              </Pressable>
            </View>
          </View>

          <View style={{ height: 40 }} />
        </ScrollView>
      </View>
    </Modal>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
      paddingTop: Platform.OS === "web" ? 67 : 0,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    closeBtn: { padding: 4 },
    title: {
      fontSize: 17,
      fontWeight: "600" as const,
      color: colors.foreground,
      fontFamily: "Inter_600SemiBold",
    },
    saveBtn: {
      backgroundColor: colors.primary,
      paddingHorizontal: 16,
      paddingVertical: 7,
      borderRadius: 8,
    },
    saveBtnText: {
      color: colors.primaryForeground,
      fontWeight: "600" as const,
      fontSize: 14,
      fontFamily: "Inter_600SemiBold",
    },
    scroll: { flex: 1, paddingHorizontal: 16 },
    section: { marginTop: 20 },
    row: { flexDirection: "row", marginTop: 0 },
    flex: { flex: 1 },
    spacer: { width: 12 },
    label: {
      fontSize: 13,
      color: colors.mutedForeground,
      marginBottom: 6,
      fontFamily: "Inter_500Medium",
      letterSpacing: 0.3,
      textTransform: "uppercase" as const,
    },
    input: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 15,
      color: colors.foreground,
      fontFamily: "Inter_400Regular",
    },
    // --- Расходы ---
    expensesHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 2,
    },
    addExpenseBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 8,
      borderWidth: 1.5,
      borderColor: colors.primary + "60",
      backgroundColor: colors.primary + "10",
    },
    addExpenseBtnText: {
      fontSize: 12,
      color: colors.primary,
      fontFamily: "Inter_600SemiBold",
    },
    expensesEmpty: {
      fontSize: 13,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
      fontStyle: "italic" as const,
      paddingVertical: 8,
    },
    expenseCard: {
      backgroundColor: colors.card,
      borderRadius: 12,
      padding: 12,
      marginTop: 10,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 10,
    },
    categoryRow: {
      flexDirection: "row",
      flexWrap: "wrap" as const,
      gap: 6,
    },
    catBtn: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 8,
      borderWidth: 1.5,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    catBtnActive: {
      borderColor: colors.expense,
      backgroundColor: colors.expense + "18",
    },
    catBtnText: {
      fontSize: 12,
      color: colors.mutedForeground,
      fontFamily: "Inter_500Medium",
    },
    catBtnTextActive: {
      color: colors.expense,
      fontFamily: "Inter_600SemiBold",
    },
    expenseAmountRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    expenseAmountInput: {
      flex: 1,
      paddingVertical: 10,
    },
    expenseDeleteBtn: {
      padding: 6,
    },
    // --- Статус ---
    statusRow: {
      flexDirection: "row",
      gap: 10,
    },
    statusBtn: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: 10,
      borderWidth: 1.5,
      borderColor: colors.border,
      alignItems: "center",
    },
    statusBtnActive: {
      borderColor: colors.income,
      backgroundColor: colors.income + "18",
    },
    statusBtnVacant: {
      borderColor: colors.expense + "60",
      backgroundColor: colors.expense + "12",
    },
    statusBtnText: {
      fontSize: 14,
      color: colors.mutedForeground,
      fontFamily: "Inter_500Medium",
    },
    statusBtnTextActive: {
      color: colors.income,
      fontFamily: "Inter_600SemiBold",
    },
    statusBtnTextVacant: {
      color: colors.expense,
      fontFamily: "Inter_600SemiBold",
    },
  });
}
