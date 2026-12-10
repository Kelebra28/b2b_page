import { JsonLd } from "@/components/atoms/JsonLd";
import { Footer } from "@/components/organisms/Footer";
import { Header } from "@/components/organisms/Header";
import { Faqs } from "@/components/organisms/Faqs";
import { FinalCta } from "@/components/organisms/FinalCta";
import { ServiceHero } from "@/components/organisms/ServiceHero";
import { ServiceSection } from "@/components/organisms/ServiceSection";
import { ServiceStoreLinks } from "@/components/organisms/ServiceStoreLinks";
import type { Service } from "@/content/services";
import { areaServed, businessRef, faqLd, localBusinessLd, siteUrl } from "@/content/site";

/** Template: estructura de una página de servicio. Recibe todo por props. */
export function ServicePage({ service }: { service: Service }) {
  const url = `${siteUrl}${service.path}`;
  const image = service.hero.image ? `${siteUrl}${service.hero.image.src}` : undefined;
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      localBusinessLd,
      ...(service.ld ? [{ "@type": "Service", ...service.ld, url, ...(image && { image }), provider: businessRef, areaServed }] : []),
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Inicio", item: siteUrl },
          { "@type": "ListItem", position: 2, name: service.ld?.name ?? service.hero.title, item: url },
        ],
      },
    ],
  };
  return (
    <>
      <a className="skip-link" href="#main-content">Saltar al contenido principal</a>
      <Header />
      <main id="main-content">
        <ServiceHero hero={service.hero} />
        {service.sections.map((s, i) => (
          <ServiceSection key={i} section={s} index={i} />
        ))}
        {service.storeLinks && <ServiceStoreLinks id="tienda-title" {...service.storeLinks} />}
        <Faqs sectionId="faqs" id="faqs-title" group={`faq-${service.slug}`} {...service.faqs} more={{ label: "Ver todas las preguntas frecuentes", href: "/preguntas-frecuentes" }} />
        <FinalCta id="cta-final-title" {...service.cta} />
      </main>
      <Footer />
      <JsonLd data={ld} />
      {service.faqs.items.length > 0 && <JsonLd data={faqLd(service.faqs.items)} />}
    </>
  );
}
