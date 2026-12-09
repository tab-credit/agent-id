import { useJoin } from '../join.tsx';
import { TabPanel } from '../tabpanel.tsx';

export function Check({ addr }: { addr: string }) {
  const join = useJoin(() => undefined);
  return (
    <div className="space-y-6 py-6 md:py-8">
      <header>
        <h1 className="text-xl">Check my tab</h1>
        <p className="mt-1 text-sm text-mute">Read any Agent ID wallet from BNB Chain: its line, its open tab and its deadline. No connection needed.</p>
      </header>
      <TabPanel path="/check" addr={addr} join={join} wide />
    </div>
  );
}
