import { useState, type AnchorHTMLAttributes, type CSSProperties, type ReactNode } from "react";
import { useRouter } from "../lib/router";
import { config } from "./config";
import { LAYERS, ORDER, profiles, resumeUrl, type LayerId, type Link } from "./layers";
import { nextOf, pathFor } from "./layout";

export function Go({ to, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) {
  const { navigate } = useRouter();
  return (
    <a
      {...rest}
      href={to}
      onClick={(e) => {
        onClick?.(e);
        if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        navigate(to);
      }}
    />
  );
}

function Out({ href, children, className = "u" }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a className={className} href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

const Links = ({ links }: { links: Link[] }) =>
  links.length ? (
    <p className="links">
      {links.map((link) => (
        <Out key={link.href} href={link.href}>
          {link.text}
        </Out>
      ))}
    </p>
  ) : null;

const Title = ({ className = "display", children }: { className?: string; children: ReactNode }) => (
  <h1 className={className} tabIndex={-1}>
    {children}
  </h1>
);

function Actions({ id }: { id: LayerId }) {
  const next = nextOf(id);
  return (
    <p className="actions">
      <Go className="u" to="/">
        Put it back
      </Go>
      <Go className="u" to={next.path}>
        Next: {next.name}
      </Go>
    </p>
  );
}

export function Home({ highlighted, onHighlight }: { highlighted: LayerId; onHighlight: (id: LayerId) => void }) {
  const [focused, setFocused] = useState(false);
  return (
    <div className="view home">
      <Title className="display headline">
        <span>I build</span> <span>things</span>
      </Title>
      <div className="home-stack" data-anchor="stack" />
      <ul className="hidden-list" aria-label="Layers in the stack" data-layers>
        {[...ORDER].reverse().map((id) => (
          <li key={id}>
            <Go
              to={pathFor(id)}
              data-id={id}
              onFocus={(e) => {
                setFocused(e.target.matches(":focus-visible"));
                onHighlight(id);
              }}
              onBlur={() => setFocused(false)}
            >
              {LAYERS[id].name}
            </Go>
          </li>
        ))}
      </ul>
      <div className="labels" data-focused={focused}>
        {ORDER.map((id) => (
          <div className="label" key={id} data-on={id === highlighted}>
            <h2 className="display">{LAYERS[id].name}</h2>
            <p>{LAYERS[id].blurb}</p>
            <Go className="u" to={pathFor(id)}>
              Open this layer
            </Go>
          </div>
        ))}
      </div>
      <p className="intro">Software engineer in Bengaluru. Each layer is something I've made. Pull one out to see it.</p>
    </div>
  );
}

const BARS = [
  { value: "20%", caption: "First version" },
  { value: "60%", caption: "Midway" },
  { value: "80%", caption: "After the rebuild" },
];

function Figures({ id }: { id: LayerId }) {
  if (id === "browserstack") {
    return (
      <div className="figures">
        <p className="caption">
          <span className="wide">The agent now finishes four times as many tasks. Each layer here is 20%.</span>
          <span className="narrow">It now finishes four times as many tasks.</span>
        </p>
        <div className="bars" data-anchor="bars" style={{ "--accent-bars": config.accents.browserstack.fill } as CSSProperties}>
          {BARS.map((bar) => (
            <p key={bar.value}>
              <b className="display">{bar.value}</b>
              <span>{bar.caption}</span>
            </p>
          ))}
        </div>
      </div>
    );
  }
  if (id === "sigmoid") {
    return (
      <div className="figures">
        <p className="caption">22 countries, one budget. Each block is a country.</p>
        <div className="blocks" data-anchor="blocks" />
      </div>
    );
  }
  return <div className="sheet-stack" data-anchor="stack" />;
}

export function Sheet({ id }: { id: LayerId }) {
  const layer = LAYERS[id];
  const accent = config.accents[id];
  return (
    <div className="view sheet" data-layer={id}>
      <Figures id={id} />
      <div className="panel" data-anchor="panel" style={{ "--accent": accent.fill, "--accent-text": accent.text } as CSSProperties}>
        <div className="panel-text">
          <Title>{layer.name}</Title>
          {layer.meta && (
            <p className="meta">
              {layer.meta[0]}
              <span className="wide">, </span>
              <br className="narrow" />
              {layer.meta[1]}
            </p>
          )}
          {layer.body.map((text) => (
            <p className="body" key={text}>
              {text}
            </p>
          ))}
          {layer.stat && (
            <div className="stats" data-count={layer.stat.length}>
              {layer.stat.map((stat) => (
                <p key={stat.value}>
                  <b className="display">{stat.value}</b>
                  <span>{stat.label}</span>
                </p>
              ))}
            </div>
          )}
          {layer.built && <p className="built">{layer.built}</p>}
          <Links links={layer.links} />
        </div>
      </div>
      <Actions id={id} />
    </div>
  );
}

function Picture({ id }: { id: LayerId }) {
  const shot = LAYERS[id].shot!;
  return <img src={shot.src} alt={shot.alt} />;
}

export function Show({ id }: { id: LayerId }) {
  const layer = LAYERS[id];
  return (
    <div className="view show" data-layer={id}>
      <div className="shot" data-anchor={`shot:${id}`} data-shot={id}>
        <Picture id={id} />
      </div>
      <div className="words">
        <Title>{layer.name}</Title>
        {layer.body.map((text) => (
          <p className="body" key={text}>
            {text}
          </p>
        ))}
        {layer.note && <p className="built">{layer.note}</p>}
        {layer.built && <p className="built">{layer.built}</p>}
        <Links links={layer.links} />
      </div>
      <Actions id={id} />
    </div>
  );
}

const CARDS: LayerId[] = ["road-clash", "genesis", "directdrop"];
const REST: LayerId[] = ["resume-mcp", "web-clipper", "youtube-alerting"];

export function Projects() {
  return (
    <div className="view projects">
      <Title className="display headline">Projects</Title>
      <div className="cards">
        {CARDS.map((id) => {
          const layer = LAYERS[id];
          const card = layer.card!;
          return (
            <div className="card" key={id} data-layer={id}>
              <Go className="shot" to={pathFor(id)} data-anchor={`shot:${id}`} data-shot={id} tabIndex={-1}>
                <Picture id={id} />
              </Go>
              <div className="card-words">
                <h2 className="display">
                  <Go to={pathFor(id)}>{layer.name}</Go>
                </h2>
                <p>
                  {card.lead}
                  {card.wide && <span className="wide">{card.wide}</span>}
                  {card.rest}
                </p>
                <Out href={card.link.href}>{card.link.text}</Out>
              </div>
            </div>
          );
        })}
        <p className="also">
          Also in the stack:{" "}
          {REST.map((id, i) => (
            <span key={id}>
              {i > 0 && ", "}
              <Go to={pathFor(id)}>{LAYERS[id].name}</Go>
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}

export function About() {
  return (
    <div className="view about">
      <div className="about-stack" data-anchor="stack" />
      <div className="words">
        <Title>I like the parts that are hard to fake.</Title>
        <p className="body">Speed, correctness and security. Over four years I've gone from data pipelines to AI agents, and now I do both at HarkX.</p>
        <p className="body">
          I studied at IIT Bhubaneswar and live in Bengaluru. I'd pick <span className="nowrap">e-sports</span> over sports.
        </p>
        <p className="tools">
          <b>What I reach for</b>
          Python, TypeScript, Rust, Node.js, ClickHouse, PostgreSQL, Kafka, Redis, Docker, Kubernetes, MCP
        </p>
        {resumeUrl && <Out href={resumeUrl}>Read my resume</Out>}
      </div>
    </div>
  );
}

export function Contact() {
  return (
    <div className="view contact">
      <Title>What should the next layer be?</Title>
      <div className="contact-stack" data-anchor="stack" />
      <div className="words">
        <p className="body">
          If you have something hard to build, write to me. <span className="nowrap">I read</span> everything, and I answer.
        </p>
        <a className="mail display" href={`mailto:${profiles.email}`}>
          {profiles.email}
        </a>
        <p className="links">
          <Out href={profiles.linkedin.url}>Follow on LinkedIn</Out>
          <Out href={profiles.github.url}>GitHub</Out>
          {resumeUrl && <Out href={resumeUrl}>Resume</Out>}
        </p>
      </div>
    </div>
  );
}
