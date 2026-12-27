export function expenseInputs({ expenses = {}, extraExpenses = [], salesFeePercent = 0 }) {
  return {
    expenses: Object.fromEntries(Object.entries(expenses).map(([key, value]) => [key, Number(value)])),
    extraExpenses: extraExpenses.map((item) => ({ ...item, amount: Number(item.amount) })),
    salesFeePercent: Number(salesFeePercent),
  }
}
