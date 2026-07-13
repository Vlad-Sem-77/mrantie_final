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
import { ObjectStatus, RentalObject, useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";

interface Props {
  visible: boolean;
  onClose: () => void;
  editObject?: RentalObject | null;
}

export default function AddObjectModal({ visible, onClose, editObject }: Props) {
  const colors = useColors();
  const { addObject, updateObject } = useApp();

  const [name, setName] = useState(editObject?.name ?? "");
  const [address, setAddress] = useState(editObject?.address ?? "");
  const [tenant, setTenant] = useState(editObject?.tenant ?? "");
  const [rent, setRent] = useState(editObject?.rent?.toString() ?? "");
  const [utilities, setUtilities] = useState(editObject?.utilities?.toString() ?? "");
  const [deposit, setDeposit] = useState(editObject?.deposit?.toString() ?? "");
  const [status, setStatus] = useState<ObjectStatus>(editObject?.status ?? "active");

  React.useEffect(() => {
    if (editObject) {
      setName(editObject.name);
      setAddress(editObject.address);
      setTenant(editObject.tenant);
      setRent(editObject.rent.toString());
      setUtilities(editObject.utilities.toString());
      setDeposit(editObject.deposit.toString());
      setStatus(editObject.status);
    } else {
      setName("");
      setAddress("");
      setTenant("");
      setRent("");
      setUtilities("");
      setDeposit("");
      setStatus("active");
    }
  }, [editObject, visible]);

  const handleSave = () => {
    if (!name.trim()) {
      Alert.alert("Ошибка", "Введите наименование объекта");
      return;
    }
    const rentNum = parseFloat(rent) || 0;
    const utilitiesNum = parseFloat(utilities) || 0;
    const depositNum = parseFloat(deposit) || 0;

    if (editObject) {
      updateObject(editObject.id, {
        name: name.trim(),
        address: address.trim(),
        tenant: tenant.trim(),
        rent: rentNum,
        utilities: utilitiesNum,
        deposit: depositNum,
        status,
      });
    } else {
      addObject({
        name: name.trim(),
        address: address.trim(),
        tenant: tenant.trim(),
        rent: rentNum,
        utilities: utilitiesNum,
        deposit: depositNum,
        status,
      });
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onClose();
  };

  const styles = makeStyles(colors);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={24} color={colors.mutedForeground} />
          </TouchableOpacity>
          <Text style={styles.title}>{editObject ? "Редактировать" : "Новый объект"}</Text>
          <TouchableOpacity onPress={handleSave} style={styles.saveBtn}>
            <Text style={styles.saveBtnText}>Сохранить</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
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

          <View style={styles.row}>
            <View style={[styles.section, styles.flex]}>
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
            <View style={styles.spacer} />
            <View style={[styles.section, styles.flex]}>
              <Text style={styles.label}>Коммуналка, ₽</Text>
              <TextInput
                style={styles.input}
                value={utilities}
                onChangeText={setUtilities}
                placeholder="0"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="numeric"
              />
            </View>
          </View>

          <View style={styles.section}>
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
                <Text style={[styles.statusBtnText, status === "vacant" && styles.statusBtnTextActive]}>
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
    closeBtn: {
      padding: 4,
    },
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
    scroll: {
      flex: 1,
      paddingHorizontal: 16,
    },
    section: {
      marginTop: 20,
    },
    row: {
      flexDirection: "row",
      marginTop: 0,
    },
    flex: {
      flex: 1,
    },
    spacer: {
      width: 12,
    },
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
      borderColor: "#E91E6360",
      backgroundColor: "#FDE8EC",
    },
    statusBtnText: {
      fontSize: 14,
      color: colors.mutedForeground,
      fontFamily: "Inter_500Medium",
    },
    statusBtnTextActive: {
      color: colors.foreground,
      fontFamily: "Inter_600SemiBold",
    },
  });
}
