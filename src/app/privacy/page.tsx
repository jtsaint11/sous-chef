export const metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-[640px]">
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">Sous Chef</p>
      <h1 className="mt-2 font-display text-4xl tracking-[-0.03em]">Privacy</h1>
      <p className="mt-4 font-display text-xl italic leading-relaxed">What the kitchen at souschefsocial.com keeps, and what you can take back.</p>
      <div className="mt-8 space-y-6 text-[15px] leading-relaxed">
        <section>
          <h2 className="font-display text-2xl">What we store</h2>
          <p className="mt-2 text-muted">An account keeps your email, username, display name, bio, neighborhood, and the password hash. Recipes, cooked plates, comments, likes, saves, follows, messages, and uploaded photos or videos are stored so the feed, cookbook, and profile can show them.</p>
        </section>
        <section>
          <h2 className="font-display text-2xl">Photos, video, and voice</h2>
          <p className="mt-2 text-muted">Photos and videos you add are stored with the dish they belong to. If you use Speak a Recipe and a model key is configured, the words you dictate are sent to that provider so the recipe can be organized. Without a key, the words stay on this service and are organized here.</p>
        </section>
        <section>
          <h2 className="font-display text-2xl">Who can see it</h2>
          <p className="mt-2 text-muted">Recipes, plates, profiles, and comments are visible to people who can open Sous Chef, unless a block hides a cook from you. Messages are visible to the people in that conversation. Cookbook notes stay with the person who wrote them.</p>
        </section>
        <section>
          <h2 className="font-display text-2xl">Blocking, reports, and deletion</h2>
          <p className="mt-2 text-muted">You can block a cook or report a recipe, plate, or person. Deleting your account from your profile or from Settings removes the account, its sessions, and the dishes and messages tied to it.</p>
        </section>
        <section>
          <h2 className="font-display text-2xl">Sessions</h2>
          <p className="mt-2 text-muted">The website keeps a signed-in session in a cookie. The iPhone app keeps the same kind of session token on the device. Signing out ends that session.</p>
        </section>
        <section>
          <h2 className="font-display text-2xl">Contact</h2>
          <p className="mt-2 text-muted">Sous Chef is published at souschefsocial.com. Questions about this policy can go to <a className="font-semibold text-terra" href="mailto:support@souschefsocial.com">support@souschefsocial.com</a>.</p>
        </section>
      </div>
    </article>
  );
}
