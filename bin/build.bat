@echo off
echo Compiling controller.exe...
C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe /out:%~dp0controller.exe /target:exe /optimize+ /reference:C:\Windows\Microsoft.NET\assembly\GAC_MSIL\UIAutomationClient\v4.0_4.0.0.0__31bf3856ad364e35\UIAutomationClient.dll /reference:C:\Windows\Microsoft.NET\assembly\GAC_MSIL\UIAutomationTypes\v4.0_4.0.0.0__31bf3856ad364e35\UIAutomationTypes.dll /reference:C:\Windows\Microsoft.NET\assembly\GAC_MSIL\WindowsBase\v4.0_4.0.0.0__31bf3856ad364e35\WindowsBase.dll %~dp0controller.cs
echo Build complete.
