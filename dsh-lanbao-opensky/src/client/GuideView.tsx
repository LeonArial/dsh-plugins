import { BrandMark } from './icons.tsx'

export interface GuideViewProps {
  onOpenUrl: (target: 'github' | 'releases' | 'readme' | 'license') => void
  onOpenFolder: (target: 'runtime' | 'data') => void
  onSwitchTab: (tab: 'console' | 'settings') => void
}

export function GuideView({ onOpenUrl, onOpenFolder, onSwitchTab }: GuideViewProps) {
  return (
    <div className="lbos-view">
      <div className="lbos-section-head">
        <div>
          <h2>使用说明</h2>
          <p>OpenSky 是一个 MIT 开源桌面 AI Agent：看当前屏幕，用鼠标/键盘操作本机桌面。本插件把它的 headless CLI 接进蓝宝，同时保留官方桌面端入口。</p>
        </div>
        <div className="lbos-section-actions">
          <button type="button" className="lbos-btn lbos-btn-sm" onClick={() => onSwitchTab('console')}>去控制台</button>
          <button type="button" className="lbos-btn lbos-btn-primary lbos-btn-sm" onClick={() => onSwitchTab('settings')}>配置模型与权限</button>
        </div>
      </div>

      <div className="lbos-guide-grid">
        <section className="lbos-guide-card">
          <h3><BrandMark size={20} /> 两种使用方式</h3>
          <p><b>蓝宝内文本控制台（本插件）</b>：直接调用 OpenSky 的 headless CLI，在蓝宝里输入文字指令、查看执行事件、在蓝宝界面里审批。适合文本控制、快速演示和集成到蓝宝工作流。</p>
          <p><b>OpenSky 官方桌面端</b>：独立 Electron 应用，提供语音、悬浮条、工作流、录屏、编号控件、浏览器命令等完整交互。可在「模型与权限」里检测、启动或打开下载页；它的模型 Key 在 OpenSky 自己的设置中配置，与本插件互不共享。</p>
          <div className="lbos-tag-list">
            <span className="lbos-tag is-ok">蓝宝内文本控制台</span>
            <span className="lbos-tag is-ok">界面内审批</span>
            <span className="lbos-tag is-ok">本地快捷命令</span>
            <span className="lbos-tag is-ok">官方桌面端启动</span>
          </div>
        </section>

        <section className="lbos-guide-card">
          <h3>快速开始</h3>
          <ol className="lbos-guide-list">
            <li><b>确认运行时</b>：默认在 <code>~/.dsh/lanbao-opensky/runtime</code>；若未就绪，到「模型与权限」点击「下载并安装运行时」，或指定已有 OpenSky 目录。</li>
            <li><b>配置模型服务</b>：选择 OpenRouter / Vercel / 自定义 OpenAI 兼容网关 / Ollama / ChatGPT（Codex CLI），保存 Base URL、模型 ID 和 API Key。仅使用本地命令时可跳过。</li>
            <li><b>授权 macOS 权限</b>：模型截图需要「屏幕录制」，模型点击/滚动需要「辅助功能」；在「模型与权限」中查看状态并打开系统设置。授权后如仍显示未授权，重启蓝宝再检测。</li>
            <li><b>先试本地命令</b>：在控制台点「打开下载文件夹」「向下滚动」「标记测试」，这些内置命令不需要模型，也能验证运行时链路。</li>
            <li><b>再试自然语言</b>：例如输入「看看当前屏幕上有什么，并告诉我下一步可以做什么」。OpenSky 会把当前主屏截图发给所选 Provider，模型提出操作批次，等待你在蓝宝里审批。</li>
          </ol>
        </section>

        <section className="lbos-guide-card">
          <h3>审批与目标校验</h3>
          <ul className="lbos-guide-list">
            <li>模型提出的点击、滚动、键入、按键等批次会先在蓝宝中弹出审批卡片；只有点「允许执行」后 OpenSky 才会发送输入。</li>
            <li>审批前 OpenSky 会记录屏幕尺寸、点击/滚动目标区域截图和焦点窗口。允许后请在 <b>15 秒内切回目标窗口</b>，等待它确认画面和焦点恢复后再执行。</li>
            <li>如果目标区域变化、窗口失焦、你接管了鼠标/键盘，OpenSky 会暂停并放弃该批次，不会盲点。</li>
            <li>审批过程中输入的文字会完整显示在卡片中（包括要键入的内容），拒绝时不会向桌面发送任何输入。</li>
          </ul>
        </section>

        <section className="lbos-guide-card">
          <h3>已知限制（来自 OpenSky CLI）</h3>
          <p>以下限制来自 OpenSky headless CLI，不是蓝宝插件引入的：</p>
          <ul className="lbos-guide-list">
            <li>仅支持文本请求；语音、悬浮条、工作流、编号控件、浏览器命令、录屏、<code>copy_region</code> 等需要官方桌面端。</li>
            <li>在 macOS/Windows 上，CLI 无法读取当前焦点窗口，因此模型提出的键入（type）和按键（press）批次会被拒绝；纯点击批次可用，内置本地命令（如 <code>press escape</code>、<code>scroll down</code>）不受影响。</li>
            <li>内置本地命令可操作的名称是固定白名单（Safari/Chrome/Finder/System Settings/桌面/下载/文档/图片/视频等），不是任意程序启动器。</li>
            <li>每次模型调用都会把当前主屏截图发送给所选 Provider；多屏时只截主屏（Linux X11 除外）。请注意屏幕上的敏感信息。</li>
            <li>OpenSky 运行在图形会话中；在锁屏、无桌面会话或权限不足时截图/输入会失败。</li>
          </ul>
        </section>

        <section className="lbos-guide-card">
          <h3>安全与隐私</h3>
          <ul className="lbos-guide-list">
            <li>API Key 仅保存在本机 <span className="lbos-mono">~/.dsh/lanbao-opensky/data.json</span>（0600），不会回传到浏览器；控制台只显示「已保存 / 环境变量已提供」状态。</li>
            <li>子进程启动时通过环境变量把 Key 交给 OpenSky；OpenSky 会在调用截图/输入辅助程序前清除这些环境变量。</li>
            <li>本地快捷命令不会上传截图；自然语言模型请求会把截图发给 Provider。使用企业自定义网关时，截图发到你配置的网关地址。</li>
            <li>插件只监听本机回环地址的 <span className="lbos-mono">/lanbao-opensky/*</span> 路由，非本机请求会被拒绝。</li>
            <li>任务历史和事件只保存在蓝宝内存中，不写入磁盘；重启蓝宝后清空。API Key 配置会持久化。</li>
          </ul>
          <div className="lbos-links">
            <button type="button" className="lbos-btn lbos-btn-sm" onClick={() => onOpenFolder('data')}>打开数据目录</button>
            <button type="button" className="lbos-btn lbos-btn-ghost lbos-btn-sm" onClick={() => onOpenFolder('runtime')}>打开运行时目录</button>
          </div>
        </section>

        <section className="lbos-guide-card">
          <h3>项目与许可</h3>
          <p>OpenSky 上游仓库：<span className="lbos-mono">github.com/saadkamal/opensky</span>，采用 MIT 许可证。本插件只通过 npm 插件方式挂载页面与宿主路由，不修改蓝宝客户端本体。</p>
          <div className="lbos-detail-list">
            <div className="lbos-detail-row">
              <span>集成方式</span>
              <span>纯蓝宝 npm 插件 + 本机 OpenSky 运行时</span>
            </div>
            <div className="lbos-detail-row">
              <span>官方桌面端</span>
              <span>独立安装，可在设置页启动</span>
            </div>
            <div className="lbos-detail-row">
              <span>桌面控制范围</span>
              <span>当前正在运行蓝宝的这台电脑</span>
            </div>
          </div>
          <div className="lbos-links">
            <button type="button" className="lbos-btn lbos-btn-sm" onClick={() => onOpenUrl('github')}>GitHub 仓库</button>
            <button type="button" className="lbos-btn lbos-btn-sm" onClick={() => onOpenUrl('releases')}>下载桌面端</button>
            <button type="button" className="lbos-btn lbos-btn-ghost lbos-btn-sm" onClick={() => onOpenUrl('license')}>查看 MIT 许可证</button>
          </div>
        </section>
      </div>
    </div>
  )
}