import type {
  LegalDocument as LegalDocumentType,
  LegalSection,
  LegalSubsection,
} from '../../lib/types/legal';
import styles from './LegalDocument.module.css';

const privacyLinks = new Set([
  'https://adssettings.google.com',
  'https://policies.google.com/technologies/ads',
  'https://www.aboutads.info/choices',
]);

function renderLinks(text: string) {
  if (!text.includes('https://')) return text;

  // Keep enclosing parentheses and sentence punctuation outside the link.
  return text.split(/(https:\/\/[^\s)]+?)(?=\)|[.,]?(?:\s|$))/).map((part, i, parts) => {
    const before = parts[i - 1];
    if (!privacyLinks.has(part) || (before && !/[\s(]$/.test(before))) return part;
    return (
      <a key={i} href={part} className={styles.policyLink} referrerPolicy="no-referrer">
        {part}
      </a>
    );
  });
}

function renderBoldText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/);
  if (parts.length === 1) {
    return <span className={styles.body}>{renderLinks(text)}</span>;
  }
  return (
    <span className={styles.body}>
      {parts.map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <strong key={i} className={styles.bold}>
              {renderLinks(part.slice(2, -2))}
            </strong>
          );
        }
        return <span key={i}>{renderLinks(part)}</span>;
      })}
    </span>
  );
}

function OrderedList({ items }: { items: string[] }) {
  return (
    <ol className={styles.orderedList}>
      {items.map((item, i) => (
        <li key={i} className={`${styles.body} ${styles.orderedItem}`}>
          {item}
        </li>
      ))}
    </ol>
  );
}

function BulletList({ items }: { items: string[] }) {
  return (
    <div className={styles.bulletList}>
      {items.map((item, i) => (
        <div key={i} className={styles.bulletRow}>
          <span className={styles.bulletDot}>{'\u2022'}</span>
          <span className={`${styles.body} ${styles.bulletText}`}>{item}</span>
        </div>
      ))}
    </div>
  );
}

function SubsectionBlock({ sub }: { sub: LegalSubsection }) {
  return (
    <div className={styles.subsection}>
      <h3 className={styles.h3}>{sub.title}</h3>
      {sub.paragraphs?.map((p, i) => (
        <div key={i} className={styles.paragraph}>
          {renderBoldText(p)}
        </div>
      ))}
      {sub.bulletPoints && sub.bulletPoints.length > 0 && (
        <BulletList items={sub.bulletPoints} />
      )}
    </div>
  );
}

function SectionBlock({ section, index }: { section: LegalSection; index: number }) {
  const numberMatch = section.title.match(/^(\d+\.)\s(.+)$/);

  return (
    <div className={`${styles.sectionBlock}${index > 0 ? ` ${styles.sectionDivider}` : ''}`}>
      <h2 className={styles.h2}>
        {numberMatch ? (
          <>
            <span className={styles.sectionNumber}>{numberMatch[1]}</span>{' '}
            {numberMatch[2]}
          </>
        ) : (
          section.title
        )}
      </h2>
      {section.paragraphs?.map((p, i) => (
        <div key={i} className={styles.paragraph}>
          {renderBoldText(p)}
        </div>
      ))}
      {section.orderedList && section.orderedList.length > 0 && (
        <OrderedList items={section.orderedList} />
      )}
      {section.bulletPoints && section.bulletPoints.length > 0 && (
        <BulletList items={section.bulletPoints} />
      )}
      {section.paragraphsAfter?.map((p, i) => (
        <div key={i} className={styles.paragraph}>
          {renderBoldText(p)}
        </div>
      ))}
      {section.subsections?.map((sub, i) => (
        <SubsectionBlock key={i} sub={sub} />
      ))}
    </div>
  );
}

type Props = {
  document: LegalDocumentType;
  locale: string;
};

export function LegalDocument({ document: doc, locale }: Props) {
  const isKo = locale === 'ko';

  return (
    <div>
      <p className={styles.caption}>
        {isKo ? `시행일자: ${doc.effectiveDate}` : `Effective date: ${doc.effectiveDate}`}
      </p>
      <p className={styles.caption}>
        {isKo ? `최종 수정일: ${doc.lastUpdated}` : `Last updated: ${doc.lastUpdated}`}
      </p>

      {doc.sections.map((section, i) => (
        <SectionBlock key={i} section={section} index={i} />
      ))}

      <div className={styles.contactBlock}>
        <p className={styles.contactName}>
          {doc.contact.developerLabel
            ? `${doc.contact.developerLabel}: ${doc.contact.developer}`
            : doc.contact.developer}
        </p>
        <p className={styles.contactLine}>
          {isKo ? `이메일: ${doc.contact.email}` : `Email: ${doc.contact.email}`}
        </p>
        <p className={styles.contactLine}>
          {isKo ? `소재지: ${doc.contact.location}` : `Location: ${doc.contact.location}`}
        </p>
      </div>
    </div>
  );
}
