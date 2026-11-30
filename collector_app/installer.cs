using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Text;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyProduct("RDR2 亡命手记")]
[assembly: AssemblyTitle("RDR2 亡命手记 安装程序")]
[assembly: AssemblyDescription("RDR2 Outlaw Journal")]

internal static class Installer
{
    const string Product = "RDR2 亡命手记";
    const string OldProduct = "荒野大镖客2收集助手";
    const string Executable = "RDR2Collector.exe";
    const string RegistryKey = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\RDR2CollectionDesktop";
    static readonly string InstallRoot = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "RDR2CollectionDesktop");
    static readonly string Programs = Environment.GetFolderPath(Environment.SpecialFolder.Programs);
    static readonly string Desk = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);

    [STAThread]
    static int Main(string[] args)
    {
        Application.EnableVisualStyles();
        try
        {
            // 每次安装解压到独立版本目录，个人记录存在另一目录。
            if (args.Length == 1 && args[0] == "/uninstall") return Uninstall();
            bool testing = args.Length == 2 && args[0] == "/test-install";
            bool updating = args.Length == 1 && args[0] == "/update-installed";
            if (args.Length > 0 && !testing && !updating) return 2;
            var assembly = Assembly.GetExecutingAssembly();
            string version = assembly.GetName().Version.ToString();
            if (updating)
            {
                // 只升级本程序已登记的安装，不启动或中断用户正在使用的窗口。
                using (var previous = Registry.CurrentUser.OpenSubKey(RegistryKey))
                {
                    Version current;
                    if (previous == null || !String.Equals(previous.GetValue("InstallLocation") as string, InstallRoot, StringComparison.OrdinalIgnoreCase)
                        || !Version.TryParse(previous.GetValue("DisplayVersion") as string, out current)
                        || current > assembly.GetName().Version) return 3;
                }
            }
            bool interactive = !testing && !updating;
            string root = testing ? Path.GetFullPath(args[1]) : InstallRoot;
            if (interactive && MessageBox.Show("安装后可以从桌面打开" + Product + "。\n\n安装位置\n" + root, Product, MessageBoxButtons.OKCancel, MessageBoxIcon.Information) != DialogResult.OK) return 0;
            Directory.CreateDirectory(root);
            string target = Path.Combine(root, "v" + version);
            if (!Directory.Exists(target))
            {
                string stage = Path.Combine(root, "安装中-" + Guid.NewGuid().ToString("N"));
                Directory.CreateDirectory(stage);
                var installed = new List<string>();
                Form progress = null;
                ProgressBar bar = null;
                if (interactive)
                {
                    progress = new Form { Text = "正在安装 " + Product, Width = 400, Height = 110, ControlBox = false, StartPosition = FormStartPosition.CenterScreen,
                        Icon = System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath) };
                    bar = new ProgressBar { Dock = DockStyle.Fill, Maximum = 1000 };
                    progress.Padding = new Padding(18);
                    progress.Controls.Add(bar);
                    progress.Show();
                    Application.DoEvents();
                }
                using (var data = assembly.GetManifestResourceStream("payload.zip"))
                using (var zip = new ZipArchive(data, ZipArchiveMode.Read))
                {
                    long total = 0, done = 0;
                    foreach (var entry in zip.Entries) total += entry.Length;
                    foreach (var entry in zip.Entries)
                    {
                        if (String.IsNullOrEmpty(entry.Name)) continue;
                        string path = Child(stage, entry.FullName);
                        Directory.CreateDirectory(Path.GetDirectoryName(path));
                        using (var input = entry.Open())
                        using (var output = new FileStream(path, FileMode.CreateNew, FileAccess.Write)) input.CopyTo(output);
                        installed.Add(entry.FullName);
                        done += entry.Length;
                        if (bar != null) { bar.Value = (int)(done * 1000 / Math.Max(1L,total)); Application.DoEvents(); }
                    }
                }
                if (progress != null) progress.Close();
                if (!File.Exists(Path.Combine(stage, Executable))) throw new IOException("安装包缺少主程序");
                File.WriteAllLines(Path.Combine(stage, "installed-files.txt"), installed, Encoding.UTF8);
                Directory.Move(stage, target);
            }
            string exe = Path.Combine(target, Executable);
            if (!File.Exists(exe) || !File.Exists(Path.Combine(target, "installed-files.txt")))
                throw new IOException("目标版本目录中缺少已安装的程序或清单");
            string warning = InstallShortcuts(root, exe, testing ? new [] { root } : new [] { Desk, Programs });
            if (warning.Length > 0)
            {
                if (interactive) MessageBox.Show(warning, Product, MessageBoxButtons.OK, MessageBoxIcon.Warning);
                else Console.Error.WriteLine(warning);
            }
            if (testing) return warning.Length == 0 ? 0 : 4;
            string remover = Path.Combine(target, "RDR2SetupHelper.exe");
            using (var key = Registry.CurrentUser.CreateSubKey(RegistryKey))
            {
                key.SetValue("DisplayName", Product);
                key.SetValue("DisplayVersion", version);
                key.SetValue("InstallLocation", root);
                key.SetValue("DisplayIcon", exe);
                key.SetValue("UninstallString", "\"" + remover + "\" /uninstall");
                key.SetValue("NoModify", 1);
                key.SetValue("NoRepair", 1);
            }
            if (interactive && MessageBox.Show("安装完成。现在打开" + Product + "？", Product, MessageBoxButtons.YesNo, MessageBoxIcon.Information) == DialogResult.Yes) Process.Start(exe);
            return !interactive && warning.Length > 0 ? 4 : 0;
        }
        catch (Exception e)
        {
            if (args.Length > 0 && (args[0] == "/test-install" || args[0] == "/update-installed")) { Console.Error.WriteLine(e.Message); return 1; }
            MessageBox.Show(e.Message, Product, MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }

    static string Child(string root, string relative)
    {
        string full = Path.GetFullPath(Path.Combine(root, relative));
        if (!full.StartsWith(root + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase)) throw new IOException("安装包内的路径无效");
        return full;
    }

    static bool IsInstalledShortcut(dynamic link, string root)
    {
        string target = (string)link.TargetPath;
        if (String.IsNullOrEmpty(target) || !Path.IsPathRooted(target) || !File.Exists(target)
            || !String.IsNullOrEmpty((string)link.Arguments)
            || !String.Equals(Path.GetFileName(target), Executable, StringComparison.OrdinalIgnoreCase)) return false;
        string directory = Path.GetDirectoryName(Path.GetFullPath(target));
        if (!String.Equals((string)link.WorkingDirectory, directory, StringComparison.OrdinalIgnoreCase)
            || !String.Equals((string)link.IconLocation, target + ",0", StringComparison.OrdinalIgnoreCase)) return false;
        string name = Path.GetFileName(directory);
        Version version;
        if (!name.StartsWith("v") || !Version.TryParse(name.Substring(1), out version)
            || !String.Equals(Path.GetDirectoryName(directory), Path.GetFullPath(root).TrimEnd(Path.DirectorySeparatorChar), StringComparison.OrdinalIgnoreCase)) return false;
        string manifest = Path.Combine(directory, "installed-files.txt");
        if (!File.Exists(manifest)) return false;
        foreach (string entry in File.ReadLines(manifest))
            if (String.Equals(entry, Executable, StringComparison.OrdinalIgnoreCase)) return true;
        return false;
    }

    static string InstallShortcuts(string root, string exe, string[] folders)
    {
        // 先检查所有同名目标，再在原目录改名。只认本程序已登记的版本，不覆盖其他快捷方式。
        dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
        foreach (string folder in folders)
        {
            string name = Path.Combine(folder, Product + ".lnk");
            if (File.Exists(name) && !IsInstalledShortcut(shell.CreateShortcut(name), root))
                throw new IOException("该位置已有其他同名快捷方式，无法更新：" + name);
        }
        var warnings = new List<string>();
        foreach (string folder in folders)
        {
            string name = Path.Combine(folder, Product + ".lnk");
            string old = Path.Combine(folder, OldProduct + ".lnk");
            if (File.Exists(old))
            {
                if (!IsInstalledShortcut(shell.CreateShortcut(old), root))
                    warnings.Add("原名称的快捷方式无法确认为本程序，已保留：" + old);
                else if (File.Exists(name)) warnings.Add("新名称已存在，旧快捷方式也已保留：" + old);
                else File.Move(old, name);
            }
            dynamic link = shell.CreateShortcut(name);
            if (File.Exists(name) && !IsInstalledShortcut(link, root))
                throw new IOException("该位置已有其他同名快捷方式，无法更新：" + name);
            link.TargetPath = exe;
            link.IconLocation = exe + ",0";
            link.WorkingDirectory = Path.GetDirectoryName(exe);
            link.Description = Product;
            link.Save();
        }
        return String.Join(Environment.NewLine, warnings);
    }

    static int Uninstall()
    {
        if (Application.ExecutablePath.StartsWith(InstallRoot + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
        {
            string helper = Path.Combine(Path.GetTempPath(), "RDR2-remove-" + Guid.NewGuid().ToString("N") + ".exe");
            File.Copy(Application.ExecutablePath, helper);
            Process.Start(helper, "/uninstall");
            return 0;
        }
        if (MessageBox.Show("要移除" + Product + "的程序文件和快捷方式吗？\n游戏存档和个人勾选记录会保留。", Product, MessageBoxButtons.YesNo, MessageBoxIcon.Question, MessageBoxDefaultButton.Button2) != DialogResult.Yes) return 0;
        string self = Application.ExecutablePath;
        foreach (string dir in Directory.GetDirectories(InstallRoot, "v*"))
        {
            string manifest = Path.Combine(dir, "installed-files.txt");
            if (!File.Exists(manifest)) continue;
            var directories = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (string relative in File.ReadAllLines(manifest))
            {
                string file = Child(dir, relative);
                if (!String.Equals(file, self, StringComparison.OrdinalIgnoreCase)) File.Delete(file);
                string parent = Path.GetDirectoryName(file);
                while (parent.Length > dir.Length) { directories.Add(parent); parent = Path.GetDirectoryName(parent); }
            }
            File.Delete(manifest);
            var order = new List<string>(directories);
            order.Sort((a,b) => b.Length.CompareTo(a.Length));
            foreach (string sub in order) if (Directory.Exists(sub) && Directory.GetFileSystemEntries(sub).Length == 0) Directory.Delete(sub);
            if (Directory.GetFileSystemEntries(dir).Length == 0) Directory.Delete(dir);
        }
        dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
        foreach (string path in new [] {Path.Combine(Desk, Product + ".lnk"), Path.Combine(Programs, Product + ".lnk")})
            if (File.Exists(path) && ((string)shell.CreateShortcut(path).TargetPath).StartsWith(InstallRoot + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase)) File.Delete(path);
        Registry.CurrentUser.DeleteSubKeyTree(RegistryKey, false);
        MessageBox.Show("已移除程序，游戏存档和个人记录已保留。", Product);
        return 0;
    }
}
