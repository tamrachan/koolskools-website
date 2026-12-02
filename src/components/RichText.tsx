import { createElement, Fragment, type ReactNode } from "react";

/* Renders HTML from the backend as React elements, keeping only a few harmless tags and no
 * attributes at all, so a product description can't inject scripts, styles, links or handlers.
 * Unknown tags are unwrapped (their text stays); dangerous ones are dropped with their contents.
 * DOMParser never runs scripts in the documents it builds. */
const ALLOWED = new Set(["p", "ul", "ol", "li", "strong", "em", "br"]);
const DROPPED = new Set(["script", "style", "iframe", "object", "embed", "template", "noscript"]);

function toReact(node: Node, key: number): ReactNode {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent;
    if (node.nodeType !== Node.ELEMENT_NODE) return null;
    const tag = (node as Element).tagName.toLowerCase();
    if (DROPPED.has(tag)) return null;
    if (tag === "br") return createElement("br", { key });
    const children = Array.from(node.childNodes, toReact);
    return createElement(ALLOWED.has(tag) ? tag : Fragment, { key }, ...children);
}

function RichText({ html, className }: { html: string; className?: string }) {
    const body = new DOMParser().parseFromString(html, "text/html").body;
    return <div className={className}>{Array.from(body.childNodes, toReact)}</div>;
}

export default RichText;
