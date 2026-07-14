import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

export type ObjectStatus = "active" | "vacant";

export type ExpenseCategory = "utilities" | "tax" | "capital_repair" | "other";

export const EXPENSE_LABELS: Record<ExpenseCategory, string> = {
  utilities: "Коммуналка",
  tax: "Налог",
  capital_repair: "Кап. ремонт",
  other: "Иное",
};

export interface ObjectExpense {
  category: ExpenseCategory;
  amount: number;
}

export interface RentalObject {
  id: string;
  name: string;
  address: string;
  tenant: string;
  rent: number;
  otherIncome: number;       // Др. поступления
  expenses: ObjectExpense[]; // Расходы (коммуналка, налог, кап.ремонт, иное)
  deposit: number;
  status: ObjectStatus;
  paymentDay?: number;       // День месяца для оплаты (1–31), опционально
  createdAt: string;
}

export type PaymentType =
  | "rent"
  | "utilities"
  | "utilities_compensation"
  | "capital_repair"
  | "tax"
  | "deposit_received"
  | "deposit_returned"
  | "other_income"
  | "other_expense"
  | "other";

export interface Payment {
  id: string;
  objectId: string;
  objectName: string;
  type: PaymentType;
  amount: number;
  date: string;
  note: string;
  paid: boolean;
}

interface AppContextType {
  objects: RentalObject[];
  payments: Payment[];
  addObject: (obj: Omit<RentalObject, "id" | "createdAt">) => void;
  updateObject: (id: string, updates: Partial<RentalObject>) => void;
  deleteObject: (id: string) => void;
  addPayment: (payment: Omit<Payment, "id">) => void;
  deletePayment: (id: string) => void;
  togglePaymentPaid: (id: string) => void;
  exportData: () => string;
  importData: (json: string) => boolean;
}

const AppContext = createContext<AppContextType | null>(null);

const STORAGE_KEY = "@rentier_data_v1";

function genId(): string {
  return Date.now().toString() + Math.random().toString(36).substr(2, 9);
}

function migrateObject(o: any): RentalObject {
  const { utilities, ...rest } = o;
  return {
    ...rest,
    otherIncome: rest.otherIncome ?? 0,
    expenses: rest.expenses ??
      (utilities != null && utilities > 0
        ? [{ category: "utilities" as ExpenseCategory, amount: utilities }]
        : []),
  };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [objects, setObjects] = useState<RentalObject[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loaded, setLoaded] = useState(false);

  const objectsRef = useRef<RentalObject[]>([]);
  const paymentsRef = useRef<Payment[]>([]);

  useEffect(() => { objectsRef.current = objects; }, [objects]);
  useEffect(() => { paymentsRef.current = payments; }, [payments]);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
      if (raw) {
        try {
          const data = JSON.parse(raw);
          if (data.objects) {
            const migrated = data.objects.map(migrateObject);
            setObjects(migrated);
            objectsRef.current = migrated;
          }
          if (data.payments) {
            const pmts = data.payments.map((p: Payment) => ({
              ...p,
              paid: p.paid ?? true,
            }));
            setPayments(pmts);
            paymentsRef.current = pmts;
          }
        } catch {}
      }
      setLoaded(true);
    });
  }, []);

  const persist = useCallback((objs: RentalObject[], pmts: Payment[]) => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ objects: objs, payments: pmts }));
  }, []);

  const addObject = useCallback(
    (obj: Omit<RentalObject, "id" | "createdAt">) => {
      const newObj: RentalObject = {
        ...obj,
        id: genId(),
        createdAt: new Date().toISOString(),
      };
      setObjects((prev) => {
        const updated = [...prev, newObj];
        objectsRef.current = updated;
        persist(updated, paymentsRef.current);
        return updated;
      });
    },
    [persist]
  );

  const updateObject = useCallback(
    (id: string, updates: Partial<RentalObject>) => {
      setObjects((prev) => {
        const updated = prev.map((o) => (o.id === id ? { ...o, ...updates } : o));
        objectsRef.current = updated;
        persist(updated, paymentsRef.current);
        return updated;
      });
    },
    [persist]
  );

  const deleteObject = useCallback(
    (id: string) => {
      setObjects((prev) => {
        const updatedObjs = prev.filter((o) => o.id !== id);
        objectsRef.current = updatedObjs;
        setPayments((pmts) => {
          const updatedPmts = pmts.filter((p) => p.objectId !== id);
          paymentsRef.current = updatedPmts;
          persist(updatedObjs, updatedPmts);
          return updatedPmts;
        });
        return updatedObjs;
      });
    },
    [persist]
  );

  const addPayment = useCallback(
    (payment: Omit<Payment, "id">) => {
      const newPayment: Payment = { ...payment, id: genId() };
      setPayments((prev) => {
        const updated = [...prev, newPayment];
        paymentsRef.current = updated;
        persist(objectsRef.current, updated);
        return updated;
      });
    },
    [persist]
  );

  const deletePayment = useCallback(
    (id: string) => {
      setPayments((prev) => {
        const updated = prev.filter((p) => p.id !== id);
        paymentsRef.current = updated;
        persist(objectsRef.current, updated);
        return updated;
      });
    },
    [persist]
  );

  const togglePaymentPaid = useCallback(
    (id: string) => {
      setPayments((prev) => {
        const updated = prev.map((p) => (p.id === id ? { ...p, paid: !p.paid } : p));
        paymentsRef.current = updated;
        persist(objectsRef.current, updated);
        return updated;
      });
    },
    [persist]
  );

  const exportData = useCallback((): string => {
    return JSON.stringify({ objects: objectsRef.current, payments: paymentsRef.current }, null, 2);
  }, []);

  const importData = useCallback(
    (json: string): boolean => {
      try {
        const data = JSON.parse(json);
        if (!data.objects || !data.payments) return false;
        const migrated = data.objects.map(migrateObject);
        setObjects(migrated);
        setPayments(data.payments);
        objectsRef.current = migrated;
        paymentsRef.current = data.payments;
        persist(migrated, data.payments);
        return true;
      } catch {
        return false;
      }
    },
    [persist]
  );

  if (!loaded) return null;

  return (
    <AppContext.Provider
      value={{
        objects,
        payments,
        addObject,
        updateObject,
        deleteObject,
        addPayment,
        deletePayment,
        togglePaymentPaid,
        exportData,
        importData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
