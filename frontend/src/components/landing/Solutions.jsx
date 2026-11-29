import { Link } from "react-router-dom";
import Reveal from "./Reveal.jsx";

const SIGNUP = "/login?mode=signup";

// Only solutions that exist are given a button. Anything still being built says so
// on its pill and offers no action, so the page never promises what PathSync cannot do.
const SOLUTIONS = [
  {
    icon: "table_chart",
    title: "School Result Compiler",
    text: "Transform school result management with intelligent score sheet processing, automatic calculations, result compilation and digital report cards.",
    status: "Live",
    live: true,
  },
  {
    icon: "school",
    title: "Student Project Creator",
    text: "Turn academic ideas into structured projects with guided research, intelligent assistance and simplified project development.",
    status: "Coming Soon",
    live: false,
  },
];

export default function Solutions() {
  return (
    <section className="psl-section" id="solutions" aria-labelledby="psl-solutions-title">
      <div className="psl-wrap">
        <Reveal as="span" className="psl-eyebrow">
          <span className="material-symbols-outlined">apps</span>
          Our Solutions
        </Reveal>

        <Reveal as="h2" id="psl-solutions-title" className="psl-h2" delay={70} style={{ marginTop: "1.1rem" }}>
          Practical Tools for Real Academic Work.
        </Reveal>

        <Reveal as="p" className="psl-lede" delay={140} style={{ marginTop: "1.1rem", maxWidth: "38rem" }}>
          PathSync is an intelligent educational technology platform providing practical digital solutions for schools,
          university students and the wider education community.
        </Reveal>

        <div className="psl-solutions">
          {SOLUTIONS.map((solution, index) => (
            <Reveal
              key={solution.title}
              delay={index * 110}
              className={`psl-card psl-solution${solution.live ? "" : " psl-solution--soon"}`}
            >
              <div className="psl-solution__head">
                <div className="psl-card__icon">
                  <span className="material-symbols-outlined">{solution.icon}</span>
                </div>
                <span className={`psl-pill ${solution.live ? "psl-pill--live" : "psl-pill--soon"}`}>
                  {solution.status}
                </span>
              </div>

              <h3 className="psl-h3">{solution.title}</h3>
              <p>{solution.text}</p>

              {solution.live ? (
                <Link className="psl-btn psl-btn--primary psl-solution__cta" to={SIGNUP}>
                  Open the Compiler
                  <span className="material-symbols-outlined" style={{ fontSize: 19 }}>
                    arrow_forward
                  </span>
                </Link>
              ) : (
                <p className="psl-solution__note">In development. Not available yet.</p>
              )}
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
