import { createTheme } from "@mantine/core";

const hh = [
  "#fff1f2",
  "#ffe0e4",
  "#ffc2c9",
  "#ff97a3",
  "#f45d70",
  "#e03148",
  "#d3122a",
  "#b10e23",
  "#8f0c1d",
  "#6f0a18",
];

export const theme = createTheme({
  primaryColor: "hh",
  colors: { hh },
  defaultRadius: "md",
  fontFamily: 'Segoe UI, system-ui, -apple-system, sans-serif',
  headings: {
    fontFamily: 'Segoe UI, system-ui, -apple-system, sans-serif',
    fontWeight: "700",
  },
  components: {
    Paper: {
      defaultProps: {
        radius: "lg",
      },
    },
    Button: {
      defaultProps: {
        radius: "md",
      },
    },
  },
});
