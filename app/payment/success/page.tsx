import { redirect } from "next/navigation";

// 레거시 토스 결제 성공 페이지입니다. 사용이 종료되어 홈으로 보냅니다.
export default function PaymentSuccessPage() {
  redirect("/");
}
