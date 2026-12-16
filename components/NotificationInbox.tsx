import { markNotificationRead } from "@/app/dashboard/notification-actions";

export type NotificationItem = { id: string; title: string; body: string | null; createdAt: Date; readAt: Date | null };

export function NotificationInbox({ items }: { items: NotificationItem[] }) {
  if (!items.length) return null;
  return <section className="creator-panel notification-inbox" aria-label="Notifications">
    <span className="section-kicker">UPDATES</span><h2>Your notifications.</h2>
    <div className="creator-submissions-list">{items.map((item) => <article className="creator-submission-row" key={item.id}>
      <div className="creator-submission-main"><strong>{item.title}</strong>{item.body && <span>{item.body}</span>}<small>{item.createdAt.toLocaleString()}</small></div>
      {!item.readAt && <form action={markNotificationRead}><input type="hidden" name="notificationId" value={item.id} /><button className="text-link">Mark read</button></form>}
    </article>)}</div>
  </section>;
}
