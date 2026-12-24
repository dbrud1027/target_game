// OVERTIME.exe 의 본체. 게임 파일(public)을 모두 안에 품고 있다가, 이 컴퓨터 안에서만 열리는 주소로 내주고
// 윈도우에 기본으로 들어 있는 엣지(없으면 크롬)를 주소창 없는 게임 창으로 띄운다. 창을 닫으면 함께 끝난다.
// 설치도 인터넷도 필요 없고, 옵션과 최고 기록은 %LOCALAPPDATA%\OVERTIME 에 남는다.
// 윈도우에 들어 있는 컴파일러(C# 5)로 만들므로 그보다 새로운 문법은 쓰지 않는다. 만들기: npm run exe
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("OVERTIME")]
[assembly: AssemblyProduct("OVERTIME")]
[assembly: AssemblyVersion("1.0.0.0")]

static class Launcher
{
    const int Port = 47110; // 기록은 주소마다 따로 저장되므로 늘 같은 포트를 쓴다. 다른 앱이 쓰고 있을 때만 다음 번호로 넘어간다
    const int Ports = 10;
    const int Patience = 60; // 창이 처음 열리기를 기다리는 시간(초)
    const int Goodbye = 5; // 창이 닫힌 뒤 끝내기까지(초). 새로고침은 그 안에 다시 이어진다

    // 게임 화면이 떠 있는 동안 이어져 있는 연결. 이 연결로 창이 닫힌 것을 안다
    const string Alive = "<script>new EventSource('/alive')</script></body>";

    static readonly Dictionary<string, string> Types = new Dictionary<string, string>
    {
        { ".html", "text/html; charset=utf-8" }, { ".js", "text/javascript; charset=utf-8" }, { ".css", "text/css; charset=utf-8" },
        { ".png", "image/png" }, { ".gif", "image/gif" }, { ".woff2", "font/woff2" }, { ".txt", "text/plain; charset=utf-8" },
    };

    static int open; // 지금 떠 있는 게임 화면의 수
    static volatile bool met; // 한 번이라도 떴는가

    [STAThread]
    static void Main(string[] args)
    {
        string home = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "OVERTIME");
        string note = Path.Combine(home, "address.txt");
        bool first;
        using (new Mutex(true, "OVERTIME-game", out first))
        {
            try
            {
                Directory.CreateDirectory(home);
                if (!first) // 이미 실행 중이면 그 게임의 창을 하나 더 연다
                {
                    Show(File.ReadAllText(note), home, args);
                    return;
                }
                TcpListener server = Listen();
                string address = "http://127.0.0.1:" + ((IPEndPoint)server.LocalEndpoint).Port + "/";
                File.WriteAllText(note, address);
                new Thread(delegate() { Serve(server); }) { IsBackground = true }.Start();
                Show(address, home, args);
                for (int alone = 0; alone < (met ? Goodbye : Patience); alone++)
                {
                    Thread.Sleep(1000);
                    if (Thread.VolatileRead(ref open) > 0) alone = -1;
                }
            }
            catch (Exception error)
            {
                MessageBox.Show("게임을 시작하지 못했습니다.\n\n" + error.Message, "OVERTIME", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }
    }

    static TcpListener Listen()
    {
        for (int i = 0; ; i++)
        {
            TcpListener server = new TcpListener(IPAddress.Loopback, Port + i);
            server.ExclusiveAddressUse = true;
            try
            {
                server.Start();
                return server;
            }
            catch (SocketException)
            {
                if (i == Ports - 1) throw;
            }
        }
    }

    // 켜자마자 음악이 나오게, 처음 누를 때까지 소리를 막는 브라우저의 규칙을 이 창에서만 푼다
    // 실행할 때 준 인자는 브라우저에 그대로 넘긴다(확인용)
    static void Show(string address, string home, string[] args)
    {
        string browser = Find("msedge.exe") ?? Find("chrome.exe");
        if (browser == null)
        {
            Process.Start(address); // 둘 다 없으면 유저가 쓰는 브라우저로 연다
            return;
        }
        string options = "--app=" + address + " --user-data-dir=\"" + Path.Combine(home, "browser") + "\" --start-maximized --force-dark-mode --autoplay-policy=no-user-gesture-required"
            + " --no-first-run --no-default-browser-check --disable-background-mode --disable-extensions --disable-sync " + string.Join(" ", args);
        Process.Start(new ProcessStartInfo(browser, options) { UseShellExecute = false });
    }

    static string Find(string name)
    {
        foreach (string root in new[] { "HKEY_CURRENT_USER", "HKEY_LOCAL_MACHINE" })
        {
            string path = Registry.GetValue(root + @"\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\" + name, "", null) as string;
            if (path != null && File.Exists(path.Trim('"'))) return path.Trim('"');
        }
        return null;
    }

    static void Serve(TcpListener server)
    {
        while (true)
        {
            TcpClient client = server.AcceptTcpClient();
            new Thread(delegate()
            {
                try
                {
                    using (client) Answer(client.GetStream());
                }
                catch (IOException) { } // 창이 닫히거나 새로고침해 받는 쪽이 먼저 끊었다
                catch (SocketException) { }
            }) { IsBackground = true }.Start();
        }
    }

    static void Answer(NetworkStream stream)
    {
        stream.ReadTimeout = 10000;
        StreamReader reader = new StreamReader(stream, Encoding.ASCII);
        string[] request = (reader.ReadLine() ?? "").Split(' ');
        while (!string.IsNullOrEmpty(reader.ReadLine())) { }
        if (request.Length < 2) return;
        string path = Uri.UnescapeDataString(request[1].Split('?')[0]).TrimStart('/');
        if (path == "alive")
        {
            Hold(stream);
            return;
        }
        if (path == "") path = "index.html";
        byte[] body = Load(path);
        string type;
        if (!Types.TryGetValue(Path.GetExtension(path), out type)) type = "application/octet-stream";
        if (body != null && path == "index.html") body = Encoding.UTF8.GetBytes(Encoding.UTF8.GetString(body).Replace("</body>", Alive));
        Send(stream, body == null ? "404 Not Found" : "200 OK", type, body ?? new byte[0]);
    }

    static void Send(NetworkStream stream, string status, string type, byte[] body)
    {
        byte[] head = Encoding.ASCII.GetBytes("HTTP/1.1 " + status + "\r\nContent-Type: " + type + "\r\nContent-Length: " + body.Length + "\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n");
        stream.Write(head, 0, head.Length);
        stream.Write(body, 0, body.Length);
    }

    static void Hold(NetworkStream stream)
    {
        byte[] head = Encoding.ASCII.GetBytes("HTTP/1.1 200 OK\r\nContent-Type: text/event-stream\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n");
        byte[] beat = Encoding.ASCII.GetBytes(":\n\n");
        stream.Write(head, 0, head.Length);
        Interlocked.Increment(ref open);
        met = true;
        try
        {
            while (true) // 받는 쪽이 사라지면 쓰다가 예외가 나며 끝난다
            {
                stream.Write(beat, 0, beat.Length);
                Thread.Sleep(500);
            }
        }
        finally
        {
            Interlocked.Decrement(ref open);
        }
    }

    // exe 안에 넣어 둔 게임 파일
    static byte[] Load(string path)
    {
        using (Stream file = Assembly.GetExecutingAssembly().GetManifestResourceStream(path))
        {
            if (file == null) return null;
            byte[] body = new byte[file.Length];
            for (int at = 0; at < body.Length; ) at += file.Read(body, at, body.Length - at);
            return body;
        }
    }
}
