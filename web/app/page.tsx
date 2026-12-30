import HomePage from "../components/home-page";

const url = "https://livestage.lexmount.io/";
const description = "A stage to compare computer-use agents on real-time interactive tasks.";
export const metadata = {
  alternates: { canonical: url, languages: { en: url, zh: url + "zh" } },
  openGraph: { url, title: "LiveStage", description },
};

export default function Page() {
  return <HomePage language="en" />;
}
