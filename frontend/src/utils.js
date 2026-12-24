export function emptyToNull(value) {
  if (value === undefined || value === null) return null;
  if (typeof value === "string" && value.trim() === "") return null;
  return value;
}

export function splitList(value) {
  if (!value) return [];
  return String(value)
    .split(/[,\s]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function listParam(value) {
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);
  return splitList(value);
}

export function nested(data, path, fallback = "") {
  return path.split(".").reduce((acc, key) => (acc && acc[key] !== undefined ? acc[key] : undefined), data) ?? fallback;
}

export function triState(value) {
  if (value === true || value === "true") return "true";
  if (value === false || value === "false") return "false";
  return "";
}

export function idsText(value) {
  return listParam(value).join(" ");
}

export function jobStatusColor(status) {
  if (status === "succeeded") return "teal";
  if (status === "failed") return "red";
  if (status === "stopped") return "gray";
  return "yellow";
}
