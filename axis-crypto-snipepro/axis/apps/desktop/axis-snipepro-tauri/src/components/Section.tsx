import { ReactNode } from "react";

interface SectionProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}

export function Section({ title, subtitle, actions, children }: SectionProps) {
  return (
    <section className="section">
      <header className="section__header">
        <div>
          <h2>{title}</h2>
          {subtitle ? <p className="section__subtitle">{subtitle}</p> : null}
        </div>
        {actions ? <div className="section__actions">{actions}</div> : null}
      </header>
      <div className="section__body">{children}</div>
    </section>
  );
}
