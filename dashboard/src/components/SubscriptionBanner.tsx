import { useSubscription } from '../contexts/SubscriptionContext';

const WARN_DAYS = 7;

/**
 * A slim banner shown above the page content when the company's subscription
 * is in a state the user should act on:
 *   - trial:      blue,  "Trial — N days left"
 *   - active+soon amber, "Subscription expires in N days"
 *   - grace:      amber, "Subscription expired — read-only"
 *   - expired:    red,   "Subscription inactive — contact your administrator"
 *   - cancelled:  red,   "Subscription cancelled"
 * No banner for healthy active subscriptions or for super admins.
 */
const SubscriptionBanner = () => {
  const { subscription, superAdmin } = useSubscription();
  if (superAdmin) return null;
  if (!subscription) return null;

  const { status, daysLeft } = subscription;

  let cls = '';
  let text = '';
  if (status === 'trial') {
    cls = 'bg-blue-50 border-blue-200 text-blue-700';
    text = `Trial — ${Math.max(0, daysLeft)} day${daysLeft === 1 ? '' : 's'} left.`;
  } else if (status === 'active' && daysLeft <= WARN_DAYS) {
    cls = 'bg-amber-50 border-amber-200 text-amber-700';
    text = `Subscription expires in ${Math.max(0, daysLeft)} day${daysLeft === 1 ? '' : 's'} — contact your administrator to renew.`;
  } else if (status === 'grace') {
    cls = 'bg-amber-50 border-amber-200 text-amber-700';
    text = 'Subscription expired — the platform is read-only until renewal.';
  } else if (status === 'expired') {
    cls = 'bg-red-50 border-red-200 text-red-700';
    text = 'Subscription inactive — contact your administrator to renew.';
  } else if (status === 'cancelled') {
    cls = 'bg-red-50 border-red-200 text-red-700';
    text = 'Subscription cancelled — contact your administrator.';
  } else {
    return null;
  }

  return (
    <div className={`mx-4 sm:mx-6 lg:mx-8 mt-4 mb-1 px-4 py-2.5 rounded-xl border text-sm font-medium ${cls}`}>
      {text}
    </div>
  );
};

export default SubscriptionBanner;
