import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { forLink } from '../../api/client';
import { HistoryView, ProfileView, StatusView } from './views';

const VIEWS = { profile: ProfileView, history: HistoryView, status: StatusView, start: StatusView };

/** Opened from a private link in chat. The link shows this one page only. */
export default function SharedLink() {
  const { token, page } = useParams();
  const client = useMemo(() => forLink(token), [token]);
  const View = VIEWS[page];
  return (
    <div className="max-w-lg mx-auto p-4 space-y-4">
      <p className="font-bold !text-gray-900 dark:!text-white">GigKavach</p>
      {View ? <View client={client} canWork={page === 'start'} /> : <p>This link isn&apos;t complete. Ask for a new one in chat.</p>}
      <p className="text-xs">This is your private link. Don&apos;t share it.</p>
    </div>
  );
}
