export const formatCurrency = (value: number): string => {
  return new Intl.NumberFormat('es-PE', {
    style: 'currency',
    currency: 'PEN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
};

export const formatInputNumber = (val: string): string => {
  if (!val) return '';
  // Reemplazar comas por puntos y eliminar caracteres no válidos (permitir un solo punto decimal)
  let clean = val.replace(/,/g, '.').replace(/[^0-9.]/g, '');
  const parts = clean.split('.');
  if (parts.length > 2) {
    clean = parts[0] + '.' + parts.slice(1).join('');
  }
  return clean;
};

export const parseInputNumber = (val: string): number => {
  if (!val) return 0;
  // Reemplazar comas por puntos y parsear como flotante
  const clean = val.replace(/,/g, '.').replace(/[^0-9.]/g, '');
  return parseFloat(clean) || 0;
};