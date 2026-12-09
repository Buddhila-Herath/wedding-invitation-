type Invitation = {
  guestName: string;
  groomName: string;
  brideName: string;
  weddingDate?: string;
  venueName?: string;
  link: string;
  accentColor?: string;
};

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

export function invitationEmail({ guestName, groomName, brideName, weddingDate, venueName, link, accentColor }: Invitation) {
  const accent = /^#[0-9a-fA-F]{6}$/.test(accentColor ?? "") ? accentColor : "#a88739";
  const couple = `${groomName} & ${brideName}`;
  const day = weddingDate && !Number.isNaN(Date.parse(`${weddingDate}T00:00:00Z`))
    ? new Date(`${weddingDate}T00:00:00Z`).toLocaleDateString("en", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
    : "";
  const details = [day, venueName ?? ""].filter(Boolean);
  const subject = `You're invited: ${couple}'s wedding`.replace(/[\r\n]+/g, " ");
  const text = [`Dear ${guestName},`, `You are invited to the wedding of ${couple}.`, ...details, `Open your invitation and let us know if you can come: ${link}`].join("\n\n");
  const html = `<div style="background:#f7f4ee;padding:32px 12px;font-family:Georgia,serif;color:#29251f;text-align:center">
<div style="max-width:480px;margin:0 auto;background:#ffffff;border-top:6px solid ${accent};border-radius:12px;padding:36px 24px">
<p style="margin:0 0 20px;font-size:15px">Dear ${escapeHtml(guestName)},</p>
<p style="margin:0;font-size:13px;letter-spacing:3px;text-transform:uppercase;color:${accent}">You are invited to the wedding of</p>
<h1 style="margin:16px 0;font-size:32px;font-weight:normal">${escapeHtml(couple)}</h1>
${details.map((line) => `<p style="margin:4px 0;font-size:15px">${escapeHtml(line)}</p>`).join("")}
<p style="margin:28px 0"><a href="${escapeHtml(link)}" style="display:inline-block;background:${accent};color:#ffffff;text-decoration:none;padding:14px 28px;border-radius:999px;font-size:15px">Open your invitation</a></p>
<p style="margin:0;font-size:12px;color:#81796c">This link is just for you. Please do not forward it.</p>
</div></div>`;
  return { subject, text, html };
}
