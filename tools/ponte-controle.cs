// Ponte do controle do Fúria Elemental
// Alguns navegadores não recebem os botões de certos controles (o Windows recebe, o navegador não).
// Este programa lê o controle direto pelo Windows (XInput e joystick clássico) e escreve o estado no
// padrão "standard" dos navegadores, uma linha JSON por mudança (e uma por segundo para dizer que está vivo):
//   botões: 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 8 Back, 9 Start, 10 L3, 11 R3,
//           12 cima, 13 baixo, 14 esquerda, 15 direita, 16 Home
//   eixos:  0/1 analógico esquerdo, 2/3 analógico direito (de -1 a 1; para cima = -1)
// O server.js abre este programa sozinho e repassa as linhas para o jogo aberto neste PC.
// Compilar: C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe /nologo /optimize /out:tools\ponte-controle.exe tools\ponte-controle.cs
using System;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

static class PonteControle
{
    [StructLayout(LayoutKind.Sequential)]
    struct XGAMEPAD { public ushort wButtons; public byte bLeftTrigger; public byte bRightTrigger; public short sThumbLX; public short sThumbLY; public short sThumbRX; public short sThumbRY; }
    [StructLayout(LayoutKind.Sequential)]
    struct XSTATE { public uint dwPacketNumber; public XGAMEPAD Gamepad; }
    [DllImport("xinput1_4.dll", EntryPoint = "XInputGetState")] static extern uint XGet14(uint i, out XSTATE s);
    [DllImport("xinput9_1_0.dll", EntryPoint = "XInputGetState")] static extern uint XGet910(uint i, out XSTATE s);

    [StructLayout(LayoutKind.Sequential)]
    struct JOYINFOEX { public uint dwSize, dwFlags, dwXpos, dwYpos, dwZpos, dwRpos, dwUpos, dwVpos, dwButtons, dwButtonNumber, dwPOV, dwReserved1, dwReserved2; }
    [DllImport("winmm.dll")] static extern uint joyGetPosEx(uint id, ref JOYINFOEX ji);

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    struct JOYCAPSW
    {
        public ushort wMid, wPid;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string szPname;
        public uint wXmin, wXmax, wYmin, wYmax, wZmin, wZmax, wNumButtons, wPeriodMin, wPeriodMax;
        public uint wRmin, wRmax, wUmin, wUmax, wVmin, wVmax, wCaps, wMaxAxes, wNumAxes, wMaxButtons;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string szRegKey;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)] public string szOEMVxD;
    }
    [DllImport("winmm.dll", CharSet = CharSet.Unicode)] static extern uint joyGetDevCapsW(UIntPtr id, ref JOYCAPSW caps, uint size);

    static int xMode = 0; // 0 = xinput1_4, 1 = xinput9_1_0, 2 = sem XInput neste PC
    static bool XRead(uint i, out XSTATE s)
    {
        s = new XSTATE();
        try
        {
            if (xMode == 0) return XGet14(i, out s) == 0;
            if (xMode == 1) return XGet910(i, out s) == 0;
        }
        catch (DllNotFoundException) { xMode++; }
        catch (EntryPointNotFoundException) { xMode++; }
        return false;
    }

    // zona morta: analógico parado vira 0 (não fica mandando tremidinhas)
    static float Dz(float f)
    {
        if (f > 1) f = 1;
        if (f < -1) f = -1;
        return Math.Abs(f) < 0.15f ? 0f : (float)Math.Round(f, 2);
    }
    static float Ax(uint v, uint min, uint max)
    {
        if (max <= min) return 0f;
        return Dz(((float)v - min) / ((float)max - min) * 2f - 1f);
    }
    static float Bit(uint bits, int k) { return ((bits >> k) & 1) != 0 ? 1f : 0f; }

    // modo Xbox (XInput): já vem no padrão
    static void MapX(XGAMEPAD g, float[] b, float[] a)
    {
        uint w = g.wButtons;
        b[0] = (w & 0x1000) != 0 ? 1 : 0; b[1] = (w & 0x2000) != 0 ? 1 : 0;
        b[2] = (w & 0x4000) != 0 ? 1 : 0; b[3] = (w & 0x8000) != 0 ? 1 : 0;
        b[4] = (w & 0x0100) != 0 ? 1 : 0; b[5] = (w & 0x0200) != 0 ? 1 : 0;
        b[6] = g.bLeftTrigger > 30 ? (float)Math.Round(g.bLeftTrigger / 255f, 2) : 0;
        b[7] = g.bRightTrigger > 30 ? (float)Math.Round(g.bRightTrigger / 255f, 2) : 0;
        b[8] = (w & 0x0020) != 0 ? 1 : 0; b[9] = (w & 0x0010) != 0 ? 1 : 0;
        b[10] = (w & 0x0040) != 0 ? 1 : 0; b[11] = (w & 0x0080) != 0 ? 1 : 0;
        b[12] = (w & 0x0001) != 0 ? 1 : 0; b[13] = (w & 0x0002) != 0 ? 1 : 0;
        b[14] = (w & 0x0004) != 0 ? 1 : 0; b[15] = (w & 0x0008) != 0 ? 1 : 0;
        b[16] = 0;
        a[0] = Dz(g.sThumbLX / 32767f); a[1] = Dz(-g.sThumbLY / 32767f);
        a[2] = Dz(g.sThumbRX / 32767f); a[3] = Dz(-g.sThumbRY / 32767f);
    }

    // joystick clássico (modo PS3/DirectInput, e também o Xbox pelo driver de joystick)
    static void MapJ(JOYINFOEX j, JOYCAPSW c, float[] b, float[] a)
    {
        for (int i = 0; i < 17; i++) b[i] = 0;
        uint t = j.dwButtons;
        if (c.wMid == 0x045E)
        {   // controle de Xbox: 1 A, 2 B, 3 X, 4 Y, 5 LB, 6 RB, 7 Back, 8 Start, 9 L3, 10 R3; gatilhos juntos no eixo Z
            b[0] = Bit(t, 0); b[1] = Bit(t, 1); b[2] = Bit(t, 2); b[3] = Bit(t, 3);
            b[4] = Bit(t, 4); b[5] = Bit(t, 5); b[8] = Bit(t, 6); b[9] = Bit(t, 7); b[10] = Bit(t, 8); b[11] = Bit(t, 9);
            float z = Ax(j.dwZpos, c.wZmin, c.wZmax);
            b[6] = z > 0 ? z : 0; b[7] = z < 0 ? -z : 0;
            a[0] = Ax(j.dwXpos, c.wXmin, c.wXmax); a[1] = Ax(j.dwYpos, c.wYmin, c.wYmax);
            a[2] = Ax(j.dwUpos, c.wUmin, c.wUmax); a[3] = Ax(j.dwRpos, c.wRmin, c.wRmax);
        }
        else
        {   // controle genérico (PS3/PC deste PC): 1 X, 2 A, 3 B, 4 Y, 5 LB, 6 RB, 7 LT, 8 RT, 9 select, 10 start, 11 L3, 12 R3, 13 home
            b[2] = Bit(t, 0); b[0] = Bit(t, 1); b[1] = Bit(t, 2); b[3] = Bit(t, 3);
            b[4] = Bit(t, 4); b[5] = Bit(t, 5); b[6] = Bit(t, 6); b[7] = Bit(t, 7);
            b[8] = Bit(t, 8); b[9] = Bit(t, 9); b[10] = Bit(t, 10); b[11] = Bit(t, 11); b[16] = Bit(t, 12);
            a[0] = Ax(j.dwXpos, c.wXmin, c.wXmax); a[1] = Ax(j.dwYpos, c.wYmin, c.wYmax);
            a[2] = Ax(j.dwZpos, c.wZmin, c.wZmax); a[3] = Ax(j.dwRpos, c.wRmin, c.wRmax);
        }
        uint pov = j.dwPOV; // setinhas: em centésimos de grau (0 = cima, 9000 = direita); parado = 65535
        if (pov <= 36000)
        {
            double d = pov / 100.0;
            if (d >= 292.5 || d <= 67.5) b[12] = 1;
            if (d >= 22.5 && d <= 157.5) b[15] = 1;
            if (d >= 112.5 && d <= 247.5) b[13] = 1;
            if (d >= 202.5 && d <= 337.5) b[14] = 1;
        }
    }

    static string Line(string id, float[] b, float[] a)
    {
        StringBuilder sb = new StringBuilder(200);
        sb.Append("{\"t\":\"pad\",\"on\":1,\"id\":\"").Append(id).Append("\",\"b\":[");
        for (int i = 0; i < b.Length; i++) { if (i > 0) sb.Append(','); sb.Append(b[i].ToString("0.##", CultureInfo.InvariantCulture)); }
        sb.Append("],\"a\":[");
        for (int i = 0; i < a.Length; i++) { if (i > 0) sb.Append(','); sb.Append(a[i].ToString("0.##", CultureInfo.InvariantCulture)); }
        sb.Append("]}");
        return sb.ToString();
    }

    [DllImport("winmm.dll")] static extern uint timeBeginPeriod(uint ms);

    // Controles ligados. Quem procura controle novo é a linha de fundo (Scanner), porque perguntar
    // por uma vaga vazia trava por até ~160 ms (medido: joystick 0 vazio = 70-160 ms). Antes isso
    // acontecia no laço principal a cada 2 s e o controle "parava" nesse tempo.
    static readonly object L = new object();
    static readonly bool[] xOn = new bool[4];
    static readonly bool[] jOn = new bool[16];
    static readonly JOYCAPSW[] jCaps = new JOYCAPSW[16];
    static uint jSize = (uint)Marshal.SizeOf(typeof(JOYINFOEX)), cSize = (uint)Marshal.SizeOf(typeof(JOYCAPSW));

    static bool AnyX() { lock (L) { for (int i = 0; i < 4; i++) if (xOn[i]) return true; } return false; }

    static void Scanner()
    {
        long lastJoyScan = -100000;
        Stopwatch sw = Stopwatch.StartNew();
        while (true)
        {
            for (uint i = 0; i < 4; i++)
            {
                bool on; lock (L) on = xOn[i];
                if (on) continue;
                XSTATE s;
                if (XRead(i, out s)) lock (L) xOn[i] = true;
            }
            // joystick clássico: com um controle de Xbox no XInput ele já está coberto, então só olha de 10 em 10 s
            long now = sw.ElapsedMilliseconds;
            if (!AnyX() || now - lastJoyScan >= 10000)
            {
                lastJoyScan = now;
                for (uint id = 0; id < 16; id++)
                {
                    bool on; lock (L) on = jOn[id];
                    if (on) continue;
                    JOYINFOEX ji = new JOYINFOEX(); ji.dwSize = jSize; ji.dwFlags = 0xFF | 0x200;
                    if (joyGetPosEx(id, ref ji) != 0) continue;
                    JOYCAPSW c = new JOYCAPSW();
                    if (joyGetDevCapsW((UIntPtr)id, ref c, cSize) != 0) continue;
                    lock (L) { jCaps[id] = c; jOn[id] = true; }
                }
            }
            Thread.Sleep(2000);
        }
    }

    static int Main()
    {
        StreamWriter o = new StreamWriter(Console.OpenStandardOutput(), new UTF8Encoding(false));
        o.AutoFlush = true;
        o.NewLine = "\n";
        const string OFF = "{\"t\":\"pad\",\"on\":0}";
        string[] xLast = new string[4];
        string[] jLast = new string[16];
        float[] b = new float[17], a = new float[4];
        bool[] xs = new bool[4], js = new bool[16];
        string cur = null, curLine = null;
        Stopwatch sw = Stopwatch.StartNew();
        long lastWrite = -10000;
        try { timeBeginPeriod(1); } catch (Exception) { } // Sleep(4) dura 4 ms de verdade (sem isso, ~16 ms)
        Thread th = new Thread(Scanner); th.IsBackground = true; th.Start();
        try
        {
            o.WriteLine(OFF);
            while (true)
            {
                long now = sw.ElapsedMilliseconds;
                string outLine = null;
                bool anyX = false;
                lock (L) { for (int i = 0; i < 4; i++) { xs[i] = xOn[i]; anyX |= xOn[i]; } for (int i = 0; i < 16; i++) js[i] = jOn[i]; }

                for (uint i = 0; i < 4; i++)
                {
                    if (!xs[i]) { if (xLast[i] != null) { xLast[i] = null; if (cur == "x" + i) { cur = null; curLine = null; } } continue; }
                    XSTATE s;
                    if (!XRead(i, out s))
                    {
                        lock (L) xOn[i] = false;
                        xLast[i] = null; if (cur == "x" + i) { cur = null; curLine = null; }
                        continue;
                    }
                    MapX(s.Gamepad, b, a);
                    string l = Line("Xbox " + (i + 1), b, a);
                    if (l != xLast[i])
                    {
                        bool first = xLast[i] == null;
                        xLast[i] = l;
                        if (outLine == null && (!first || cur == null)) { outLine = l; cur = "x" + i; }
                    }
                    if (cur == "x" + i) curLine = l;
                }

                for (uint id = 0; id < 16; id++)
                {
                    if (!js[id]) { if (jLast[id] != null) { jLast[id] = null; if (cur == "j" + id) { cur = null; curLine = null; } } continue; }
                    JOYCAPSW c; lock (L) c = jCaps[id];
                    if (anyX && c.wMid == 0x045E) continue; // o mesmo controle de Xbox já lido pelo XInput: não lê duas vezes
                    JOYINFOEX ji = new JOYINFOEX();
                    ji.dwSize = jSize;
                    ji.dwFlags = 0xFF | 0x200; // tudo + setinhas em graus
                    if (joyGetPosEx(id, ref ji) != 0)
                    {
                        lock (L) jOn[id] = false;
                        jLast[id] = null; if (cur == "j" + id) { cur = null; curLine = null; }
                        continue;
                    }
                    MapJ(ji, c, b, a);
                    string l = Line("Joystick " + (id + 1) + " (" + c.wMid.ToString("X4") + ":" + c.wPid.ToString("X4") + ")", b, a);
                    if (l != jLast[id])
                    {
                        bool first = jLast[id] == null;
                        jLast[id] = l;
                        if (outLine == null && (!first || cur == null)) { outLine = l; cur = "j" + id; }
                    }
                    if (cur == "j" + id) curLine = l;
                }

                if (outLine != null) { o.WriteLine(outLine); lastWrite = now; }
                else if (now - lastWrite >= 1000) { o.WriteLine(curLine ?? OFF); lastWrite = now; }
                Thread.Sleep(4);
            }
        }
        catch (Exception) { return 0; } // o servidor fechou: termina junto
    }
}
