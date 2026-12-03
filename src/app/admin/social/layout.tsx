import { Abas } from "@/components/shell/Abas";
import { PageHeader } from "@/components/shell/PageHeader";
import { ABAS_SOCIAL } from "./abas";

export default function SocialLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <PageHeader
        eyebrow="Marketing"
        title="Social Media"
        description="Posts, stories e reels do Instagram: rascunhos, agenda, grupos de hashtags e publicação (automática pelo Zernio ou manual)."
      />
      <Abas abas={ABAS_SOCIAL} />
      {children}
    </div>
  );
}
