import HomePage from "../../components/home-page";

const url = "https://livestage.lexmount.io/";
const description = "让电脑操作智能体在实时交互任务中同台竞技。";
export const metadata = {
  description,
  alternates: { canonical: url + "zh", languages: { en: url, zh: url + "zh" } },
  openGraph: { url: url + "zh", title: "LiveStage", description },
};

export default function Page() {
  return <HomePage language="zh" />;
}
