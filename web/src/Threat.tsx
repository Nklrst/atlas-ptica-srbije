import React from 'react'

// Redove sastavlja alati/pages.py, isti su na statičnoj strani vrste.
export function Threat({ b }) {
  if (!b.ugrozenost?.length) return null
  return (
    <dl className="threat">
      {b.ugrozenost.map(([place, value, note, url]) => (
        <React.Fragment key={place + note}>
          <dt>{place}</dt>
          <dd>
            <b>{value}</b>{' '}
            {url ? (
              <a href={url} target="_blank" rel="noreferrer">
                {note}
              </a>
            ) : (
              <span>{note}</span>
            )}
          </dd>
        </React.Fragment>
      ))}
    </dl>
  )
}
