// 本工程只使用少量 wx 接口，这里给出最小声明，避免引入额外类型包。
declare const wx: any;
declare function App(options: any): void;
declare function Page(options: any): void;
declare function getApp(): any;
declare namespace WechatMiniprogram {
  type IAnyObject = Record<string, any>;
}
