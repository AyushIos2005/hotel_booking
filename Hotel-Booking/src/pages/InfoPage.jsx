import React from "react";
import { Link } from "react-router-dom";
import { PAGES, SUPPORT_EMAIL } from "./infoContent";

// One template for every static Company / Support / Legal page
const InfoPage = ({ slug }) => {
  const page = PAGES[slug];
  return (
    <article className="pt-28 pb-20 px-6 max-w-3xl mx-auto text-gray-600 leading-relaxed">
      <h1 className="font-playfair text-4xl text-gray-800">{page.title}</h1>
      <p className="mt-4 text-lg">{page.intro}</p>
      {page.sections?.map(([heading, body]) => (
        <section key={heading} className="mt-8">
          <h2 className="text-xl font-medium text-gray-800">{heading}</h2>
          <p className="mt-2">{body}</p>
        </section>
      ))}
      {slug === "sitemap" && (
        <ul className="mt-6 grid gap-2 sm:grid-cols-2">
          {[["/", "Home"], ["/rooms", "Hotels"], ["/partners", "Partner With Us"], ...Object.entries(PAGES).map(([k, v]) => [`/${k}`, v.title])].map(([to, t]) => (
            <li key={to}><Link to={to} className="text-indigo-600 hover:underline">{t}</Link></li>
          ))}
        </ul>
      )}
      <p className="mt-10 border-t border-gray-200 pt-6">Questions? Email <a href={`mailto:${SUPPORT_EMAIL}`} className="text-indigo-600 underline break-all">{SUPPORT_EMAIL}</a></p>
    </article>
  );
};
export default InfoPage;
