import { useMemo, useRef, useState } from 'react';
import { Copy, Download } from '../../components/Controls';
import { csvLayoutFor, formatNumber } from '../../lib/i18n/format';
import type { AppProps } from '../../lib/model';
import {
  buildSettlementCsv,
  calculateSettlement,
  canRemoveParticipant,
  DEFAULT_TRIP,
  formatPlainTextSummary,
  LIMITS,
  validateExpenseInput,
  validateParticipantName,
  type Expense,
  type Participant,
  type SplitErrorCode,
  type TripInput,
} from './split';

function cloneDefaultTrip(): TripInput {
  return {
    participants: DEFAULT_TRIP.participants.map((p) => ({ ...p })),
    expenses: DEFAULT_TRIP.expenses.map((e) => ({
      ...e,
      participantIds: [...e.participantIds],
    })),
  };
}

function interpolate(template: string, vars: Record<string, string | number>): string {
  return Object.entries(vars).reduce(
    (acc, [key, value]) => acc.replaceAll(`{${key}}`, String(value)),
    template,
  );
}

export default function App({ lang, ui, common }: AppProps) {
  const [trip, setTrip] = useState<TripInput>(cloneDefaultTrip);
  const nextIdRef = useRef(1);

  const [newName, setNewName] = useState('');
  const [participantError, setParticipantError] = useState<SplitErrorCode | null>(null);

  const [description, setDescription] = useState('');
  const [amountRaw, setAmountRaw] = useState('');
  const [payerId, setPayerId] = useState<string>(DEFAULT_TRIP.participants[0].id);
  const [splitIds, setSplitIds] = useState<string[]>(() =>
    DEFAULT_TRIP.participants.map((p) => p.id),
  );
  const [expenseError, setExpenseError] = useState<SplitErrorCode | null>(null);

  const settlement = useMemo(() => calculateSettlement(trip), [trip]);

  const formatMoney = (value: number) =>
    formatNumber(lang, value, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const formatInt = (value: number) =>
    formatNumber(lang, value, { maximumFractionDigits: 0 });

  const errorText = (code: SplitErrorCode) => ui[`err_${code}`] ?? ui.err_invalidAmount;

  const generateId = (prefix: string) => {
    const id = `${prefix}-${nextIdRef.current}`;
    nextIdRef.current += 1;
    return id;
  };

  const handleAddParticipant = () => {
    const check = validateParticipantName(newName, trip.participants);
    if (!check.ok) {
      setParticipantError(check.error);
      return;
    }
    const added: Participant = { id: generateId('p'), name: check.data };
    setTrip((prev) => ({
      ...prev,
      participants: [...prev.participants, added],
    }));
    setSplitIds((prev) => [...prev, added.id]);
    setNewName('');
    setParticipantError(null);
  };

  const handleRemoveParticipant = (id: string) => {
    const check = canRemoveParticipant(id, trip);
    if (!check.ok) {
      setParticipantError(check.error);
      return;
    }
    const remainingParticipants = trip.participants.filter((p) => p.id !== id);
    const updatedExpenses = trip.expenses.map((expense) => ({
      ...expense,
      participantIds: expense.participantIds.filter((pid) => pid !== id),
    }));
    setTrip({
      participants: remainingParticipants,
      expenses: updatedExpenses,
    });
    setSplitIds((prev) => prev.filter((pid) => pid !== id));
    if (payerId === id && remainingParticipants.length > 0) {
      setPayerId(remainingParticipants[0].id);
    }
    setParticipantError(null);
  };

  const toggleNewExpenseParticipant = (id: string) => {
    setSplitIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
    setExpenseError(null);
  };

  const handleAddExpense = () => {
    const parsedAmount = amountRaw.trim() === '' ? Number.NaN : Number(amountRaw);
    const check = validateExpenseInput(
      {
        description,
        amount: parsedAmount,
        payerId,
        participantIds: splitIds,
      },
      trip.participants,
      trip.expenses.length,
    );
    if (!check.ok) {
      setExpenseError(check.error);
      return;
    }
    const created: Expense = {
      id: generateId('e'),
      description: check.data.description,
      amount: check.data.amount,
      payerId: check.data.payerId,
      participantIds: check.data.participantIds,
    };
    setTrip((prev) => ({
      ...prev,
      expenses: [...prev.expenses, created],
    }));
    setDescription('');
    setAmountRaw('');
    setSplitIds(trip.participants.map((p) => p.id));
    setExpenseError(null);
  };

  const handleToggleExistingExpenseParticipant = (expenseId: string, participantId: string) => {
    setTrip((prev) => ({
      ...prev,
      expenses: prev.expenses.map((expense) => {
        if (expense.id !== expenseId) return expense;
        const exists = expense.participantIds.includes(participantId);
        if (exists && expense.participantIds.length <= 1) {
          setExpenseError('noExpenseParticipants');
          return expense;
        }
        setExpenseError(null);
        const nextIds = exists
          ? expense.participantIds.filter((pid) => pid !== participantId)
          : [...expense.participantIds, participantId];
        return { ...expense, participantIds: nextIds };
      }),
    }));
  };

  const handleRemoveExpense = (expenseId: string) => {
    setTrip((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((expense) => expense.id !== expenseId),
    }));
    setExpenseError(null);
  };

  const handleClearExpenses = () => {
    setTrip((prev) => ({
      ...prev,
      expenses: [],
    }));
    setExpenseError(null);
  };

  const handleResetSample = () => {
    const sample = cloneDefaultTrip();
    setTrip(sample);
    setNewName('');
    setDescription('');
    setAmountRaw('');
    setPayerId(sample.participants[0].id);
    setSplitIds(sample.participants.map((p) => p.id));
    setParticipantError(null);
    setExpenseError(null);
  };

  const summaryText = settlement.ok
    ? formatPlainTextSummary(
        settlement.data,
        {
          title: ui.summaryTitle,
          totalSpent: ui.totalSpentLabel,
          transfersNeeded: ui.transfersNeededLabel,
          settled: ui.allSettledMessage,
          transfersHeading: ui.transfersHeading,
          balancesHeading: ui.balancesTitle,
          paidLabel: ui.paidCol,
          shareLabel: ui.shareCol,
          paysWord: ui.paysWord,
        },
        formatMoney,
      )
    : '';

  const csvText = settlement.ok
    ? buildSettlementCsv(
        settlement.data,
        {
          sectionBalances: ui.csvSectionBalances,
          sectionTransfers: ui.csvSectionTransfers,
          sectionExpenses: ui.csvSectionExpenses,
          person: ui.personCol,
          totalPaid: ui.paidCol,
          totalShare: ui.shareCol,
          netBalance: ui.netBalanceCol,
          from: ui.csvFromCol,
          to: ui.csvToCol,
          amount: ui.amountCol,
          description: ui.descriptionCol,
          paidBy: ui.paidByCol,
          splitAmong: ui.splitAmongCol,
        },
        csvLayoutFor(lang),
      )
    : '';

  const formatSignedMoney = (cents: number, amount: number) => {
    const formatted = formatMoney(Math.abs(amount));
    if (cents > 0) return `+${formatted}`;
    if (cents < 0) return `−${formatted}`;
    return formatted;
  };

  return (
    <div className="stack">
      <div className="split">
        <div className="stack">
          <section className="panel stack">
            <div className="row">
              <h2>{ui.participantsTitle}</h2>
              <span className="meta">
                {ui.memberCountLabel}: <strong dir="ltr">{formatInt(trip.participants.length)}</strong>
              </span>
            </div>

            <div className="stack">
              {trip.participants.map((person) => (
                <div key={person.id} className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <span>{person.name}</span>
                  <button
                    type="button"
                    className="btn"
                    aria-label={interpolate(ui.removeParticipantAria, { name: person.name })}
                    onClick={() => handleRemoveParticipant(person.id)}
                  >
                    {ui.removeParticipant}
                  </button>
                </div>
              ))}
            </div>

            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                handleAddParticipant();
              }}
            >
              <label>
                {ui.newParticipantLabel}
                <input
                  type="text"
                  maxLength={LIMITS.maxNameLength}
                  placeholder={ui.newParticipantPlaceholder}
                  value={newName}
                  onChange={(e) => {
                    setNewName(e.target.value);
                    if (participantError) setParticipantError(null);
                  }}
                />
              </label>
              <div className="actions">
                <button type="submit" className="btn">
                  {ui.addParticipant}
                </button>
              </div>
            </form>

            {participantError && <p role="alert">{errorText(participantError)}</p>}
          </section>

          <section className="panel stack">
            <h2>{ui.addExpenseTitle}</h2>

            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                handleAddExpense();
              }}
            >
              <div className="pair">
                <label>
                  {ui.descriptionLabel}
                  <input
                    type="text"
                    maxLength={LIMITS.maxDescriptionLength}
                    placeholder={ui.descriptionPlaceholder}
                    value={description}
                    onChange={(e) => {
                      setDescription(e.target.value);
                      if (expenseError) setExpenseError(null);
                    }}
                  />
                </label>

                <label>
                  {ui.amountLabel}
                  <input
                    type="number"
                    min={LIMITS.minAmount}
                    max={LIMITS.maxAmount}
                    step="0.01"
                    placeholder={ui.amountPlaceholder}
                    value={amountRaw}
                    onChange={(e) => {
                      setAmountRaw(e.target.value);
                      if (expenseError) setExpenseError(null);
                    }}
                  />
                </label>
              </div>

              <label>
                {ui.payerLabel}
                <select
                  value={payerId}
                  onChange={(e) => {
                    setPayerId(e.target.value);
                    if (expenseError) setExpenseError(null);
                  }}
                >
                  {trip.participants.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name}
                    </option>
                  ))}
                </select>
              </label>

              <fieldset
                className="stack"
                style={{ border: 'none', padding: 0, margin: 0, minWidth: 0 }}
              >
                <div className="row" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <legend style={{ padding: 0, fontWeight: 600 }}>{ui.splitAmongLabel}</legend>
                  <div className="actions">
                    <button
                      type="button"
                      className="btn"
                      onClick={() => {
                        setSplitIds(trip.participants.map((p) => p.id));
                        setExpenseError(null);
                      }}
                    >
                      {ui.selectAll}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => {
                        setSplitIds([]);
                        setExpenseError(null);
                      }}
                    >
                      {ui.clearSelection}
                    </button>
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem 1rem' }}>
                  {trip.participants.map((person) => (
                    <label
                      key={person.id}
                      style={{
                        display: 'inline-flex',
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: '0.4rem',
                        cursor: 'pointer',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={splitIds.includes(person.id)}
                        onChange={() => toggleNewExpenseParticipant(person.id)}
                      />
                      <span>{person.name}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="actions">
                <button type="submit" className="btn primary">
                  {ui.addExpense}
                </button>
                <button type="button" className="btn" onClick={handleResetSample}>
                  {ui.resetSample}
                </button>
                <button type="button" className="btn" onClick={handleClearExpenses}>
                  {ui.clearExpenses}
                </button>
              </div>
            </form>

            {expenseError && <p role="alert">{errorText(expenseError)}</p>}
          </section>
        </div>

        <section className="panel stack">
          <h2>{ui.summaryTitle}</h2>

          {settlement.ok ? (
            <div className="stack" aria-live="polite">
              <div className="pair">
                <div className="stack">
                  <span>{ui.totalSpentLabel}</span>
                  <span className="stat" dir="ltr">
                    {formatMoney(settlement.data.totalSpent)}
                  </span>
                </div>
                <div className="stack">
                  <span>{ui.transfersNeededLabel}</span>
                  <span className="stat" dir="ltr">
                    {formatInt(settlement.data.transfers.length)}
                  </span>
                </div>
              </div>

              <p className="meta">
                {ui.averagePerPersonLabel}:{' '}
                <strong dir="ltr">{formatMoney(settlement.data.averagePerPerson)}</strong>
              </p>

              <div className="stack">
                <h3>{ui.transfersHeading}</h3>
                {settlement.data.isSettled ? (
                  <div className="panel stack">
                    <strong>{ui.allSettledTitle}</strong>
                    <span className="meta">{ui.allSettledMessage}</span>
                  </div>
                ) : (
                  <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                    {settlement.data.transfers.map((transfer) => (
                      <li
                        key={`${transfer.fromId}-${transfer.toId}`}
                        className="row"
                        style={{
                          flexWrap: 'wrap',
                          gap: '0.5rem',
                          paddingBlock: '0.5rem',
                          borderBottom: '1px solid rgba(128, 128, 128, 0.25)',
                        }}
                      >
                        <span>
                          <strong>{transfer.fromName}</strong> {ui.paysWord}{' '}
                          <strong>{transfer.toName}</strong>
                        </span>
                        <strong dir="ltr">{formatMoney(transfer.amount)}</strong>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="actions">
                <Download
                  common={common}
                  text={'\ufeff' + csvText}
                  name="trip-expense-settlement.csv"
                  type="text/csv"
                />
                <Copy common={common} text={summaryText}>
                  {ui.copySummary}
                </Copy>
              </div>

              <div className="stack">
                <h3>{ui.summaryPreviewTitle}</h3>
                <pre className="output" dir="ltr">
                  {summaryText}
                </pre>
              </div>

              <p className="meta">{ui.privacyNote}</p>
            </div>
          ) : (
            <p role="alert">{errorText(settlement.error)}</p>
          )}
        </section>
      </div>

      {settlement.ok && (
        <>
          <section className="panel stack">
            <h3>{ui.balancesTitle}</h3>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>{ui.personCol}</th>
                    <th>{ui.paidCol}</th>
                    <th>{ui.shareCol}</th>
                    <th>{ui.netBalanceCol}</th>
                    <th>{ui.statusCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {settlement.data.balances.map((member) => {
                    const statusLabel =
                      member.netBalanceCents > 0
                        ? ui.statusCreditor
                        : member.netBalanceCents < 0
                          ? ui.statusDebtor
                          : ui.statusSettled;
                    const balanceColor =
                      member.netBalanceCents > 0
                        ? '#15803d'
                        : member.netBalanceCents < 0
                          ? '#b91c1c'
                          : undefined;
                    return (
                      <tr key={member.participantId}>
                        <td>
                          <strong>{member.name}</strong>
                        </td>
                        <td dir="ltr">{formatMoney(member.totalPaid)}</td>
                        <td dir="ltr">{formatMoney(member.totalShare)}</td>
                        <td dir="ltr" style={{ fontWeight: 600, color: balanceColor }}>
                          {formatSignedMoney(member.netBalanceCents, member.netBalance)}
                        </td>
                        <td>{statusLabel}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel stack">
            <h3>{ui.expensesTitle}</h3>
            {settlement.data.expenses.length === 0 ? (
              <p className="meta">{ui.noExpensesMessage}</p>
            ) : (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>{ui.descriptionCol}</th>
                      <th>{ui.amountCol}</th>
                      <th>{ui.paidByCol}</th>
                      <th>{ui.splitAmongCol}</th>
                      <th>{ui.actionsCol}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {settlement.data.expenses.map((expense) => {
                      const approxEach =
                        expense.participantIds.length > 0
                          ? expense.amountCents / expense.participantIds.length / 100
                          : 0;
                      return (
                        <tr key={expense.id}>
                          <td>
                            <strong>{expense.description}</strong>
                          </td>
                          <td dir="ltr">{formatMoney(expense.amount)}</td>
                          <td>{expense.payerName}</td>
                          <td>
                            <div className="stack" style={{ gap: '0.35rem' }}>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem 0.75rem' }}>
                                {trip.participants.map((person) => (
                                  <label
                                    key={person.id}
                                    style={{
                                      display: 'inline-flex',
                                      flexDirection: 'row',
                                      alignItems: 'center',
                                      gap: '0.3rem',
                                      cursor: 'pointer',
                                    }}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={expense.participantIds.includes(person.id)}
                                      onChange={() =>
                                        handleToggleExistingExpenseParticipant(expense.id, person.id)
                                      }
                                    />
                                    <span>{person.name}</span>
                                  </label>
                                ))}
                              </div>
                              <span className="meta">
                                {interpolate(ui.splitCountLabel, {
                                  count: expense.participantIds.length,
                                  total: trip.participants.length,
                                })}{' '}
                                · <span dir="ltr">{formatMoney(approxEach)}</span> {ui.eachUnit}
                              </span>
                            </div>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn"
                              aria-label={interpolate(ui.removeExpenseAria, {
                                description: expense.description,
                              })}
                              onClick={() => handleRemoveExpense(expense.id)}
                            >
                              {ui.removeExpense}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
