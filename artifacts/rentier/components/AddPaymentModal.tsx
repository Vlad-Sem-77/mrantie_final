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
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { PaymentType, RentalObject, useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";

interface Props {
  visible: boolean;
  onClose: () => void;
  selectedObject?: RentalObject | null;
  presetType?: PaymentType | null;
}

const PAYMENT_TYPES: { type: PaymentType; label: string; isIncome: boolean }[] = [
  { type: "rent", label: "Аренда", isIncome: true },
  { type: "deposit_received", label: "Залог получен", isIncome: true },
  { type: "deposit_returned", label: "Залог возвращён", isIncome: false },
  { type: "utilities", label: "Оплата коммуналки", isIncome: false },
  { type: "utilities_compensation", label: "Компенсация коммуналки", isIncome: true },
  { type: "capital_repair", label: "Капремонт", isIncome: false },
  { type: "tax", label: "Налог", isIncome: false },
  { type: "other_income", label: "Иной доход", isIncome: true },
  { type: "other_expense", label: "Иной расход", isIncome: false },
  { type: "other", label: "Прочее (уст.)", isIncome: true },
];

function todayString(): string {
  const d = new Date();
  return `${d.getDate().toString().padStart(2, "0")}.${(d.getMonth() + 1).toString().padStart(2, "0")}.${d.getFullYear()}`;
}

export default function AddPaymentModal({ visible, onClose, selectedObject, presetType }: Props) {
  const colors = useColors();
  const { objects, addPayment } = useApp();

  const [objectId, setObjectId] = useState(selectedObject?.id ?? "");
  const [type, setType] = useState<PaymentType>(presetType ?? "rent");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(todayString);
  const [paid, setPaid] = useState(true);

  React.useEffect(() => {
    if (!visible) return;
    const targetId = selectedObject?.id ?? (objects[0]?.id ?? "");
    setObjectId(targetId);
    const targetType = presetType ?? "rent";
    setType(targetType);
    const obj = selectedObject ?? objects.find((o) => o.id === targetId);
    if (targetType === "rent" && obj) {
      setAmount(obj.rent.toString());
    } else if (targetType === "deposit_received" && obj) {
      setAmount(obj.deposit.toString());
    } else if (targetType === "utilities" && obj) {
      const utilitiesExpense = (obj.expenses ?? []).find((e) => e.category === "utilities");
      setAmount(utilitiesExpense ? utilitiesExpense.amount.toString() : "");
    } else {
      setAmount("");
    }
    setNote("");
    setDate(todayString());
    setPaid(true);
  }, [visible]);

  // Update amount when type changes (after mount)
  const handleTypeChange = (newType: PaymentType) => {
    setType(newType);
    const obj = objects.find((o) => o.id === objectId);
    if (!obj) return;
    if (newType === "rent") setAmount(obj.rent.toString());
    else if (newType === "deposit_received") setAmount(obj.deposit.toString());
    else if (newType === "utilities") {
      const utilitiesExpense = (obj.expenses ?? []).find((e) => e.category === "utilities");
      setAmount(utilitiesExpense ? utilitiesExpense.amount.toString() : "");
    } else {
      setAmount("");
    }
  };

  const handleObjectChange = (id: string) => {
    setObjectId(id);
    const obj = objects.find((o) => o.id === id);
    if (!obj) return;
    if (type === "rent") setAmount(obj.rent.toString());
    else if (type === "deposit_received") setAmount(obj.deposit.toString());
    else if (type === "utilities") {
      const utilitiesExpense = (obj.expenses ?? []).find((e) => e.category === "utilities");
      setAmount(utilitiesExpense ? utilitiesExpense.amount.toString() : "");
    }
  };

  const handleSave = () => {
    if (!objectId) {
      Alert.alert("Ошибка", "Выберите объект");
      return;
    }
    const amountNum = parseFloat(amount.replace(",", "."));
    if (!amountNum || amountNum <= 0) {
      Alert.alert("Ошибка", "Введите сумму платежа");
      return;
    }
    const obj = objects.find((o) => o.id === objectId);
    addPayment({
      objectId,
      objectName: obj?.name ?? "",
      type,
      amount: amountNum,
      date,
      note: note.trim(),
      paid,
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onClose();
  };

  const styles = makeStyles(colors);
  const selectedTypeInfo = PAYMENT_TYPES.find((t) => t.type === type);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={24} color={colors.mutedForeground} />
          </TouchableOpacity>
          <Text style={styles.title}>Добавить платёж</Text>
          <TouchableOpacity onPress={handleSave} style={styles.saveBtn}>
            <Text style={styles.saveBtnText}>Добавить</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {!selectedObject && (
            <View style={styles.section}>
              <Text style={styles.label}>Объект</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {objects.map((obj) => (
                  <Pressable
                    key={obj.id}
                    style={[styles.chip, objectId === obj.id && styles.chipActive]}
                    onPress={() => handleObjectChange(obj.id)}
                  >
                    <Text style={[styles.chipText, objectId === obj.id && styles.chipTextActive]}>
                      {obj.name}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          )}

          <View style={styles.section}>
            <Text style={styles.label}>Тип платежа</Text>
            <View style={styles.typeGrid}>
              {PAYMENT_TYPES.map((pt) => (
                <Pressable
                  key={pt.type}
                  style={[
                    styles.typeBtn,
                    type === pt.type && (pt.isIncome ? styles.typeBtnIncome : styles.typeBtnExpense),
                  ]}
                  onPress={() => handleTypeChange(pt.type)}
                >
                  <Text style={[styles.typeBtnText, type === pt.type && styles.typeBtnTextActive]}>
                    {pt.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>
              Сумма, ₽ —{" "}
              <Text style={{ color: selectedTypeInfo?.isIncome ? colors.income : colors.expense }}>
                {selectedTypeInfo?.isIncome ? "доход" : "расход"}
              </Text>
            </Text>
            <TextInput
              style={[
                styles.input,
                styles.amountInput,
                { color: selectedTypeInfo?.isIncome ? colors.income : colors.expense },
              ]}
              value={amount}
              onChangeText={setAmount}
              placeholder="0"
              placeholderTextColor={colors.mutedForeground}
              keyboardType="numeric"
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>Дата (ДД.ММ.ГГГГ)</Text>
            <TextInput
              style={styles.input}
              value={date}
              onChangeText={setDate}
              placeholder="01.01.2025"
              placeholderTextColor={colors.mutedForeground}
              keyboardType="numbers-and-punctuation"
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>Примечание</Text>
            <TextInput
              style={[styles.input, styles.noteInput]}
              value={note}
              onChangeText={setNote}
              placeholder="Необязательно"
              placeholderTextColor={colors.mutedForeground}
              multiline
            />
          </View>

          <View style={[styles.section, styles.paidRow]}>
            <View>
              <Text style={styles.paidTitle}>Оплачено</Text>
              <Text style={styles.paidSub}>Можно изменить в истории</Text>
            </View>
            <Switch
              value={paid}
              onValueChange={setPaid}
              trackColor={{ false: colors.border, true: colors.income + "80" }}
              thumbColor={paid ? colors.income : colors.mutedForeground}
            />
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
    label: {
      fontSize: 13,
      color: colors.mutedForeground,
      marginBottom: 8,
      fontFamily: "Inter_500Medium",
      letterSpacing: 0.3,
      textTransform: "uppercase" as const,
    },
    chip: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 20,
      borderWidth: 1.5,
      borderColor: colors.border,
      marginRight: 8,
      backgroundColor: colors.card,
    },
    chipActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primary + "22",
    },
    chipText: {
      fontSize: 13,
      color: colors.mutedForeground,
      fontFamily: "Inter_500Medium",
    },
    chipTextActive: {
      color: colors.primary,
      fontFamily: "Inter_600SemiBold",
    },
    typeGrid: {
      flexDirection: "row",
      flexWrap: "wrap" as const,
      gap: 8,
    },
    typeBtn: {
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: 10,
      borderWidth: 1.5,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    typeBtnIncome: {
      borderColor: colors.income,
      backgroundColor: colors.income + "18",
    },
    typeBtnExpense: {
      borderColor: colors.expense,
      backgroundColor: colors.expense + "18",
    },
    typeBtnText: {
      fontSize: 13,
      color: colors.mutedForeground,
      fontFamily: "Inter_500Medium",
    },
    typeBtnTextActive: {
      color: colors.foreground,
      fontFamily: "Inter_600SemiBold",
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
    amountInput: {
      fontSize: 28,
      fontFamily: "Inter_700Bold",
      textAlign: "center",
    },
    noteInput: {
      minHeight: 72,
      textAlignVertical: "top",
    },
    paidRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: colors.card,
      borderRadius: 12,
      padding: 14,
    },
    paidTitle: {
      fontSize: 15,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
    },
    paidSub: {
      fontSize: 12,
      color: colors.mutedForeground,
      fontFamily: "Inter_400Regular",
      marginTop: 2,
    },
  });
}
