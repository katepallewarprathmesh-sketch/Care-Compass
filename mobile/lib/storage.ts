// Tiny storage wrapper. Keeps the offline emergency card + recent cases on device only.
import AsyncStorage from "@react-native-async-storage/async-storage";

const storage = {
  getItem: (k: string) => AsyncStorage.getItem(k),
  setItem: (k: string, v: string) => AsyncStorage.setItem(k, v),
  removeItem: (k: string) => AsyncStorage.removeItem(k),
};

export default storage;
