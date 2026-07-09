package ru.psbank.testit.dashboard

import com.github.ajalt.clikt.core.CliktCommand
import com.github.ajalt.clikt.core.subcommands
import ru.psbank.testit.dashboard.commands.Analyze
import ru.psbank.testit.dashboard.commands.Merge
import ru.psbank.testit.dashboard.commands.Parse

class DashboardCreator : CliktCommand() {
    override fun run() = Unit
}

fun main(args: Array<String>) = DashboardCreator().subcommands(
    Analyze(),
    Merge(),
    Parse(),
).main(args)
