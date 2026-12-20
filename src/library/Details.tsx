import { type Word } from '../model.ts'
import { conjugate } from '../study/conjugation.ts'
import { persons } from '../study/practice.ts'
import { Sound, DetailSection } from '../shared/shared.tsx'
export function Details({
  w,
  translated,
  collapsible = false,
}: {
  w: Word
  translated: boolean
  collapsible?: boolean
}) {
  const c = w.comparison
  return (
    <div className="details">
      <div className="metadata">
        {w.kind} · {w.level} (estimated) · {w.topic}
      </div>
      {w.article && (
        <dl className="inflection">
          <div>
            <dt>Article</dt>
            <dd>{w.article}</dd>
          </div>
          {w.article !== 'die (plural)' && (
            <div>
              <dt>Singular</dt>
              <dd>
                {w.de
                  .split(' / ')
                  .filter((x) => /^(der|die|das) /.test(x))
                  .join(' / ')}
              </dd>
            </div>
          )}
          <div>
            <dt>Plural</dt>
            <dd>{w.article === 'die (plural)' ? w.de : w.plural}</dd>
          </div>
        </dl>
      )}
      {c && (
        <>
          {translated && c.en !== w.en && <p>{c.en}</p>}
          <dl className="inflection">
            {[
              ['Positive', c.positive],
              ['Comparative', c.comparative],
              ['Superlative', c.superlative],
            ].map(
              ([label, form]) =>
                form && (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{form}</dd>
                  </div>
                ),
            )}
          </dl>
          {translated && c.note && <p>{c.note}</p>}
        </>
      )}
      {w.verbs.map((v) => {
        const tenses = conjugate(v)
        return (
          <section key={v.verb}>
            {w.verbs.length > 1 || w.de !== v.verb ? (
              <h3>
                {v.verb} <Sound value={v.verb} /> {translated && ' · ' + v.en}
              </h3>
            ) : null}
            <p className="pattern">
              <b>{v.kind}</b>
              <br />
              {translated ? v.pattern : v.pattern.replace(/\s*\([^)]*\)/g, '')}
            </p>
            {tenses.map(({ name, forms }) => (
              <DetailSection
                key={name}
                title={name === 'Perfekt' ? name + ' · ' + v.auxiliary : name}
                collapsible={collapsible}
              >
                <dl className="forms" lang="de">
                  {forms.map((form, i) => (
                    <div key={persons[i]}>
                      <dt>{persons[i]}</dt>
                      <dd>{form}</dd>
                    </div>
                  ))}
                </dl>
              </DetailSection>
            ))}
            <DetailSection title="Example sentences" collapsible={collapsible}>
              {tenses.map(({ name, example }) => (
                <div className="example" key={name}>
                  <div>
                    <b>{name}</b>
                    <span lang="de">{example}</span>
                  </div>
                  <Sound value={example} />
                </div>
              ))}
            </DetailSection>
          </section>
        )
      })}
      {w.phrase && (
        <DetailSection title="Common expressions" collapsible={collapsible}>
          <div className="example">
            <div>
              <span lang="de">{w.phrase.split(' = ')[0]}</span>
              {translated && <small>{w.phrase.split(' = ')[1]}</small>}
            </div>
            <Sound value={w.phrase.split(' = ')[0]} />
          </div>
        </DetailSection>
      )}
      {translated && w.note && (
        <DetailSection title="Usage" collapsible={collapsible}>
          <p>{w.note}</p>
        </DetailSection>
      )}
    </div>
  )
}
