import { Chip, Group, Text } from "@mantine/core";

export function ChipField({ label, options, value, onChange }) {
  return (
    <div>
      <Text size="sm" fw={500} mb={8}>
        {label}
      </Text>
      <Chip.Group multiple value={value} onChange={onChange}>
        <Group gap="xs">
          {options.map(([optionValue, optionLabel]) => (
            <Chip key={optionValue} value={optionValue} variant="outline">
              {optionLabel}
            </Chip>
          ))}
        </Group>
      </Chip.Group>
    </div>
  );
}
