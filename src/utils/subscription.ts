export const isSubscriptionOverdue = (
  billDue: string | Date | null | undefined,
  now: Date = new Date(),
): boolean => {
  if (!billDue) return false;

  const dueTime = billDue instanceof Date ? billDue.getTime() : Date.parse(billDue);
  return Number.isFinite(dueTime) && dueTime < now.getTime();
};
