import HomePage from "../../components/home-page";

const url = "https://livestage.lexmount.io/";
const description = "找到适合你的实时电脑操作智能体。";
export const metadata = {
  description,
  alternates: { canonical: url + "zh", languages: { en: url, zh: url + "zh" } },
  openGraph: { url: url + "zh", title: "LiveStage", description },
};

export default function Page() {
  return <HomePage language="zh" />;
}
