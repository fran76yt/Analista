// Punto de entrada de Analista.exe.
//
// Solo puede haber una copia: si ya hay otra abierta (en la bandeja), esta
// le pide que enseñe su ventana y se cierra. Con --minimized (así arranca
// con Windows) empieza escondida en la bandeja; con --rotaciones abre también
// el editor de rotaciones.

using System;
using System.Linq;
using System.Threading;
using System.Windows.Forms;

namespace Analista.App
{
    static class Program
    {
        [STAThread]
        static void Main(string[] args)
        {
            bool first;
            using (var mutex = new Mutex(true, AppInfo.SingleInstanceMutex, out first))
            using (var showRequests = new EventWaitHandle(false, EventResetMode.AutoReset, AppInfo.ShowWindowEvent))
            {
                if (!first)
                {
                    showRequests.Set();
                    return;
                }
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                bool minimized = HasArg(args, AppInfo.MinimizedArg);
                Application.Run(new TrayApp(minimized, HasArg(args, AppInfo.RotationsArg), showRequests));
                GC.KeepAlive(mutex);
            }
        }

        static bool HasArg(string[] args, string name)
        {
            return args.Any(a => string.Equals(a, name, StringComparison.OrdinalIgnoreCase));
        }
    }
}
