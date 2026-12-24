export const metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-[640px]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Sous Chef</p>
      <h1 className="mt-2 font-display text-4xl tracking-[-0.03em]">Terms</h1>
      <p className="mt-4 font-display text-xl italic leading-relaxed">The kitchen at souschefsocial.com, for what you cooked and how you cooked it.</p>
      <div className="mt-8 space-y-6 text-[15px] leading-relaxed">
        <section>
          <h2 className="font-display text-2xl">Your cooking</h2>
          <p className="mt-2 text-muted">You keep the recipes, plates, and notes you publish. By posting them, you let Sous Chef show them to other cooks in the feed, on profiles, and in the cookbook features.</p>
        </section>
        <section>
          <h2 className="font-display text-2xl">What does not belong here</h2>
          <p className="mt-2 text-muted">Do not post someone else&apos;s private information, harassment, or content you do not have the right to share. Cooks can report a post or a person, and a cook can be blocked.</p>
        </section>
        <section>
          <h2 className="font-display text-2xl">Accounts</h2>
          <p className="mt-2 text-muted">Keep your password to yourself. You can sign out at any time, and you can delete your own account from your profile. Demo cooks are shared samples and cannot be deleted.</p>
        </section>
        <section>
          <h2 className="font-display text-2xl">The beta table</h2>
          <p className="mt-2 text-muted">Sous Chef is a small beta. Uploads, recipes, and new accounts have limits, and the service may refuse a post that would go past them.</p>
        </section>
        <section>
          <h2 className="font-display text-2xl">Contact</h2>
          <p className="mt-2 text-muted">These terms cover Sous Chef at souschefsocial.com. Write to <a className="font-semibold text-terra" href="mailto:support@souschefsocial.com">support@souschefsocial.com</a> with a question about them.</p>
        </section>
      </div>
    </article>
  );
}
