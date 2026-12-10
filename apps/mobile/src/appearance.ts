import { useColorScheme } from "react-native";

const light = {
  statusBar: "dark-content" as "dark-content" | "light-content",
  surface: "#FAFCFB", panel: "#FFFFFF", text: "#18362F", muted: "#50655D",
  border: "#CCDAD4", accent: "#0F6E56", button: "#0F6E56",
  errorText: "#8C2718", errorSurface: "#FFF3EA",
};
const dark: typeof light = {
  statusBar: "light-content",
  surface: "#101C18", panel: "#172720", text: "#EDF6F1", muted: "#B3C8BE",
  border: "#354D42", accent: "#80DFB7", button: "#13694F",
  errorText: "#FFCDC1", errorSurface: "#402820",
};

export type Palette = typeof light;
export function usePalette() {
  return useColorScheme() === "dark" ? dark : light;
}
