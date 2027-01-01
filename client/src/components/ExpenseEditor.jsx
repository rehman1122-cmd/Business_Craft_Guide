import { UiText } from '../context/I18nContext'
import { Field, inputClass } from './ui'
import { formatPKR } from '../lib/format'

const money = { required: true, type: 'number', min: 0, max: 100000000, step: 1, className: inputClass }

export function ExpenseEditor({ rows = [], directCostNote, value, onChange }) {
  const { expenses = {}, extraExpenses = [], salesFeePercent = 0 } = value
  function update(patch) {
    onChange({ ...value, ...patch })
  }
  function updateExtra(index, patch) {
    update({ extraExpenses: extraExpenses.map((item, i) => (i === index ? { ...item, ...patch } : item)) })
  }
  const incomplete = Object.values(expenses).includes('') || extraExpenses.some((row) => row.amount === '')
  const monthly = [
    ...rows.map((row) => ({ ...row, amount: expenses[row.key] ?? row.amount })),
    ...extraExpenses,
  ].reduce(
    (sum, row) =>
      sum + (row.period === 'once' ? 0 : row.period === 'annual' ? Math.round(row.amount / 12) : Number(row.amount)),
    0
  )
  function rowInput({ key, label, hint, amount, period }) {
    return (
      <Field key={key} label={label + (period === 'annual' ? ' · yearly' : '')} hint={hint}>
        <input
          {...money}
          value={expenses[key] ?? amount}
          onChange={(e) => update({ expenses: { ...expenses, [key]: e.target.value } })}
        />
      </Field>
    )
  }
  return (
    <fieldset className="min-w-0 space-y-4 rounded-2xl border border-line p-4 dark:border-white/15 sm:col-span-2">
      <legend className="px-2 font-serif text-xl"><UiText text={"Operating budget"} /></legend>
      <p className="text-sm"> <UiText text={"Illustrative amounts in PKR per month unless marked yearly. Replace them with quotes. Set a cost to zero if it is prepaid or already included in payroll, utilities or direct costs."} /> </p>
      {directCostNote && (
        <p className="text-xs">
          <strong><UiText text={"Include in direct costs (%)"} /></strong> · {directCostNote} <UiText text={"Count each item once."} /> </p>
      )}
      <div className="space-y-3">{rows.slice(0, 6).map(rowInput)}</div>
      <Field
        label="Sales commissions & payment fees (%)"
        hint="Share of sales paid to platforms, payment processors or sales agents. Exclude fees already in direct costs."
      >
        <input
          {...money}
          max={100}
          step={0.01}
          value={salesFeePercent}
          onChange={(e) => update({ salesFeePercent: e.target.value })}
        />
      </Field>
      <details>
        <summary className="cursor-pointer text-sm font-semibold"><UiText text={"Staff, premises, insurance & renewals"} /></summary>
        <div className="mt-3 space-y-3">{rows.slice(6).map(rowInput)}</div>
      </details>
      <p className="text-xs"> <UiText text={"Annual bills are spread over twelve months, rounded to the nearest rupee. Plan separately for bills due upfront. One-time costs increase the launch budget only."} /> </p>
      {extraExpenses.map((item, index) => (
        <div key={index} className="space-y-2 border-t border-line pt-3">
          <Field label={'Expense name ' + (index + 1)}>
            <input
              required
              maxLength={45}
              className={inputClass}
              placeholder="e.g. Initial legal review"
              value={item.label}
              onChange={(e) => updateExtra(index, { label: e.target.value })}
            />
          </Field>
          <Field label="Frequency">
            <select
              className={inputClass}
              value={item.period}
              onChange={(e) => updateExtra(index, { period: e.target.value })}
            >
              <option value="monthly"><UiText text={"Monthly"} /></option>
              <option value="annual"><UiText text={"Yearly"} /></option>
              <option value="once"><UiText text={"One-time at launch"} /></option>
            </select>
          </Field>
          <Field label="Amount (PKR)">
            <input {...money} value={item.amount} onChange={(e) => updateExtra(index, { amount: e.target.value })} />
          </Field>
          <button
            type="button"
            className="text-sm underline"
            onClick={() => update({ extraExpenses: extraExpenses.filter((_, i) => i !== index) })}
          >
            <UiText text="Remove expense" />
          </button>
        </div>
      ))}
      {extraExpenses.length < 10 && (
        <button
          type="button"
          className="text-sm font-semibold underline"
          onClick={() => update({ extraExpenses: [...extraExpenses, { label: '', amount: 0, period: 'monthly' }] })}
        >
          <UiText text="+ Add an expense" />
        </button>
      )}
      <div className="rounded-xl bg-sand p-3 text-sm dark:bg-white/10">
        <strong>
          {incomplete
            ? <UiText text={"Complete the amounts or enter 0 for unused expenses."} />
            : 'Additional overhead · ' + formatPKR(monthly) + '/month'}
        </strong>
        <p className="mt-1 text-xs"> <UiText text={"Excludes payroll, rent, utilities, direct costs and sales commissions. See the income statement for the full estimate before income tax and financing."} /> </p>
      </div>
    </fieldset>
  )
}
